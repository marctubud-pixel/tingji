/* Local audio only. Recorder chunks belong to one stream, in index order. */
(() => {
  'use strict'
  const RATE = 16000
  const PART_MS = 3000
  const MUTED_MS = 2500
  let active = null

  function problem(message, name = 'NotSupportedError') {
    return Object.assign(new Error(message), {name})
  }
  function microphoneError(err) {
    const text = {
      NotAllowedError: '麦克风权限未开启。请在浏览器的网站设置和系统隐私设置中允许使用麦克风。',
      SecurityError: '此页面不能访问麦克风，请在系统浏览器中打开并允许录音。',
      NotFoundError: '没有检测到麦克风，请检查设备连接。',
      NotReadableError: '麦克风暂时不可用，请结束通话或关闭占用麦克风的应用后再试。',
      OverconstrainedError: '当前麦克风不支持录音配置，请更换输入设备。',
      InvalidStateError: '请回到当前网页，再点击开始录音。',
      AbortError: '本次录音已取消，请重新开始。'
    }
    return problem(text[err?.name] || '无法启动麦克风，请检查录音权限和输入设备。', err?.name || 'NotReadableError')
  }
  function safely(fn) {
    try { fn()?.catch?.(() => {}) } catch {}
  }
  function endMedia(stream) {
    stream?.getTracks().forEach(track => safely(() => track.stop()))
  }

  // Start the audio context on the original tap. The analyser is optional.
  // A zero-gain sink keeps Safari processing without playing back the mic.
  function levelMeter(report) {
    let context, analyser, source, gain, data, floats, frame, last = 0, level = 0
    function pause() {
      if (frame != null) cancelAnimationFrame(frame)
      frame = null
      level = 0
      if (report) safely(() => report(0))
    }
    function close() {
      pause()
      for (const node of [source, analyser, gain]) if (node) safely(() => node.disconnect())
      if (context) safely(() => context.close())
      context = analyser = source = gain = data = null
    }
    function tick(now) {
      if (!analyser) return
      frame = requestAnimationFrame(tick)
      if (now - last < 40) return
      last = now
      if (floats) analyser.getFloatTimeDomainData(data)
      else analyser.getByteTimeDomainData(data)
      let energy = 0
      for (let j = 0; j < data.length; j++) {
        const v = floats ? data[j] : (data[j] - 128) / 128
        energy += v * v
      }
      const db = 10 * Math.log10(Math.max(1e-10, energy / data.length))
      const value = Math.max(0, Math.min(1, (db + 58) / 48))
      level += (value - level) * (value > level ? .7 : .22)
      safely(() => report(level < .003 ? 0 : level))
    }
    const resume = () => {
      if (context && context.state !== 'running') safely(() => context.resume())
      if (analyser && frame == null) frame = requestAnimationFrame(tick)
    }
    if (typeof report === 'function') {
      try {
        const AC = window.AudioContext || window.webkitAudioContext
        context = new AC()
        resume()
      } catch { close() }
    }
    return {
      pause, resume, close,
      attach(stream) {
        if (!context) return
        try {
          source = context.createMediaStreamSource(stream)
          analyser = context.createAnalyser()
          analyser.fftSize = 2048
          floats = !!analyser.getFloatTimeDomainData
          data = floats ? new Float32Array(analyser.fftSize) : new Uint8Array(analyser.fftSize)
          gain = context.createGain()
          gain.gain.value = 0
          source.connect(analyser)
          analyser.connect(gain)
          gain.connect(context.destination)
          resume()
        } catch { close() }
      }
    }
  }

  function openRecorder(stream) {
    const Recorder = window.MediaRecorder
    const mp4 = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4']
    const opus = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
    const types = /Apple/.test(navigator.vendor || '') ? [...mp4, ...opus] : [...opus, ...mp4]
    // Some WebKit builds report support but reject an explicit codec at start.
    for (const mimeType of [...types, '']) {
      try {
        if (mimeType && !Recorder.isTypeSupported?.(mimeType)) continue
        const r = mimeType ? new Recorder(stream, {mimeType, audioBitsPerSecond: 64000}) : new Recorder(stream)
        r.start(PART_MS)
        return r
      } catch (err) {
        if (err.name === 'SecurityError' || err.name === 'NotAllowedError') throw microphoneError(err)
      }
    }
    throw problem('当前浏览器无法编码录音，请使用新版 Safari 或 Chrome，也可以直接导入音频。')
  }

  async function startCapture({onLevel, onInterrupt, onChunk, onChunkError, signal} = {}) {
    if (window.isSecureContext === false) {
      throw problem('浏览器录音需要安全连接。手机请使用 HTTPS，电脑本机也可用 localhost。')
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      throw problem('这个浏览器不支持网页录音。请在 Safari 或 Chrome 中打开，或导入音频。')
    }
    if (active) throw problem('已有录音进行中，请先结束它。', 'InvalidStateError')
    if (signal?.aborted) throw microphoneError({name: 'AbortError'})
    const token = active = {}
    const meter = levelMeter(onLevel)
    let stream, track, recorder, cancelled = false
    let stopping = false, finished = false, discarded = false, warned = false
    let mutedTimer, endTimer, wake, wakePending = false, mime = ''
    let resolve, draftError
    const parts = [], pending = new Set(), listeners = []
    const done = new Promise(ok => { resolve = ok })
    const listen = (target, type, handler) => {
      target.addEventListener(type, handler)
      listeners.push(() => target.removeEventListener(type, handler))
    }
    const releaseSession = () => {
      for (const off of listeners.splice(0)) off()
      clearTimeout(mutedTimer)
      clearTimeout(endTimer)
      releaseWake()
      meter.close()
      endMedia(stream)
      if (active === token) active = null
    }

    // Never allow a late permission response to leave the microphone running.
    const cancelPending = () => { cancelled = true; meter.close() }
    window.addEventListener('pagehide', cancelPending)
    signal?.addEventListener('abort', cancelPending)
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {channelCount: {ideal: 1}, echoCancellation: {ideal: true}, noiseSuppression: {ideal: true}},
          video: false
        })
      } catch (err) { throw microphoneError(err) }
      if (cancelled || signal?.aborted) throw microphoneError({name: 'AbortError'})
      track = stream.getAudioTracks()[0]
      if (!track || track.readyState === 'ended') throw microphoneError({name: 'NotReadableError'})
      recorder = openRecorder(stream)
    } catch (err) {
      releaseSession()
      throw err
    } finally {
      window.removeEventListener('pagehide', cancelPending)
      signal?.removeEventListener('abort', cancelPending)
    }

    const recording = () => !stopping && recorder.state === 'recording'
    const awake = () => recording() && !document.hidden
    function releaseWake() {
      const lock = wake
      wake = null
      if (lock) safely(() => lock.release())
    }
    async function acquireWake() {
      if (!awake() || !navigator.wakeLock?.request || wake || wakePending) return
      wakePending = true
      try {
        const lock = await navigator.wakeLock.request('screen')
        if (!awake()) return safely(() => lock.release())
        wake = lock
        lock.addEventListener('release', () => { if (wake === lock) wake = null }, {once: true})
      } catch {
        // Screen wake lock is best-effort; battery saver can refuse it.
      } finally { wakePending = false }
    }

    function checkpoint() {
      if (recording()) safely(() => recorder.requestData())
    }
    function notify(reason) {
      if (warned || discarded) return
      warned = true
      if (onInterrupt) safely(() => onInterrupt(reason))
    }
    function finish() {
      if (finished) return
      finished = stopping = true
      releaseSession()
      const blob = new Blob(discarded ? [] : parts, {type: mime || recorder.mimeType || ''})
      parts.length = 0
      // Ensure UI cleanup cannot race the last IndexedDB write.
      Promise.allSettled([...pending]).then(() => resolve(blob))
    }
    function stop() {
      if (stopping) return done
      stopping = true
      clearTimeout(mutedTimer)
      meter.pause()
      releaseWake()
      // Stop enqueues final dataavailable before stop. Keep both listeners alive.
      endTimer = setTimeout(() => {
        finish()
        notify('浏览器未完成录音封装，请核对已收到的片段。')
      }, 4500)
      if (recorder.state !== 'inactive') {
        try { recorder.stop() }
        catch { finish(); notify('录音设备已断开，请核对已收到的片段。') }
      }
      return done
    }
    function discard() {
      if (!finished) {
        discarded = true
        stop()
        finish()
      }
      return done.then(() => undefined)
    }
    function interrupt(reason = '麦克风已断开，录音已停止。') {
      if (stopping) return
      stop()
      notify(reason)
    }
    function checkMute() {
      clearTimeout(mutedTimer)
      if (!recording() || !track.muted) return
      checkpoint()
      mutedTimer = setTimeout(() => {
        if (recording() && track.muted) interrupt('麦克风因通话或系统限制中断，录音已停止。')
      }, MUTED_MS)
    }
    function checkInput() {
      if (stopping) return
      if (track.readyState === 'ended' || stream.active === false) return interrupt()
      if (recorder.state === 'inactive') return interrupt('系统已停止录音，请检查录音内容。')
      checkMute()
      if (awake()) { meter.resume(); acquireWake() }
    }
    function pause() {
      if (!recording()) return false
      checkpoint()
      try { recorder.pause() }
      catch { interrupt('暂停录音失败，录音已停止。'); return false }
      clearTimeout(mutedTimer)
      meter.pause()
      releaseWake()
      return true
    }
    function resume() {
      if (stopping || recorder.state !== 'paused') return false
      if (track.readyState === 'ended') { interrupt(); return false }
      try { recorder.resume() }
      catch { interrupt('无法恢复麦克风，请重新开始录音。'); return false }
      checkInput()
      return !stopping
    }
    function writeFailed(error) {
      if (draftError || discarded) return
      draftError = error || problem('录音草稿写入失败。', 'QuotaExceededError')
      if (onChunkError) safely(() => onChunkError(draftError))
    }
    function receive({data}) {
      if (finished || discarded || !data?.size) return
      mime ||= data.type || recorder.mimeType || ''
      const index = parts.push(data) - 1
      if (!onChunk) return
      try {
        const write = Promise.resolve(onChunk(data, index, mime)).catch(writeFailed)
        pending.add(write)
        write.then(() => pending.delete(write))
      } catch (err) { writeFailed(err) }
    }
    listen(recorder, 'dataavailable', receive)
    listen(recorder, 'error', () => interrupt('系统中断了录音，请核对已收到的片段。'))
    listen(recorder, 'stop', () => {
      const unexpected = !stopping
      finish()
      if (unexpected) notify('浏览器已停止录音，请检查录音内容。')
    })
    listen(track, 'ended', () => interrupt())
    listen(track, 'mute', checkMute)
    listen(track, 'unmute', checkInput)
    listen(stream, 'inactive', () => interrupt())
    listen(document, 'visibilitychange', () => {
      if (document.hidden) { checkpoint(); releaseWake() }
      else checkInput()
    })
    listen(window, 'pagehide', () => interrupt('离开录音页面，录音已停止。'))
    listen(document, 'freeze', () => interrupt('页面被系统暂停，录音已停止。'))
    if (signal) listen(signal, 'abort', discard)
    meter.attach(stream)
    checkInput()
    return {
      pause, resume, stop, discard,
      get mime() { return mime || recorder.mimeType || '' },
      get state() { return stopping ? 'inactive' : recorder.state },
      get draftError() { return draftError }
    }
  }

  async function decodePCM(blob) {
    if (!blob?.size) throw problem('音频为空，请重新录制或导入。', 'EncodingError')
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
    const AC = window.AudioContext || window.webkitAudioContext
    let ctx, realtime = false
    // decodeAudioData resamples into the context's rate. A 1-frame offline
    // context avoids allocating a hardware-rate copy or requesting audio output.
    try {
      if (Offline) ctx = new Offline(1, 1, RATE)
      else if (AC) { ctx = new AC({sampleRate: RATE}); realtime = true }
    } catch {}
    if (!ctx) throw problem('浏览器缺少音频解码能力，请使用新版 Safari 或 Chrome。')
    try {
      const bytes = await blob.arrayBuffer()
      const buffer = await new Promise((ok, fail) => {
        const p = ctx.decodeAudioData(bytes, ok, fail)
        p?.then(ok, fail)
      })
      if (!buffer?.length || !buffer.numberOfChannels || !buffer.sampleRate) throw new Error()
      let mono = buffer.getChannelData(0)
      if (buffer.numberOfChannels > 1) {
        mono = new Float32Array(buffer.length)
        for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
          const samples = buffer.getChannelData(ch)
          for (let i = 0; i < samples.length; i++) mono[i] += samples[i] / buffer.numberOfChannels
        }
      }
      if (buffer.sampleRate === RATE) return mono
      // Fallback for browsers which ignore the requested decoding rate.
      const step = buffer.sampleRate / RATE
      const result = new Float32Array(Math.max(1, Math.round(mono.length / step)))
      for (let i = 0; i < result.length; i++) {
        const a = i * step, j = Math.floor(a)
        if (step < 1) {
          result[i] = mono[j] + (mono[Math.min(j + 1, mono.length - 1)] - mono[j]) * (a - j)
        } else {
          const b = Math.min((i + 1) * step, mono.length)
          let sum = 0
          for (let k = j; k < b; k++) sum += mono[k] * (Math.min(k + 1, b) - Math.max(a, k))
          result[i] = sum / (b - a)
        }
      }
      return result
    } catch {
      throw problem('音频格式不支持或文件不完整，请尝试 WAV、MP3 或 M4A。', 'EncodingError')
    } finally {
      if (realtime) safely(() => ctx.close())
    }
  }

  window.startCapture = startCapture
  window.decodePCM = decodePCM
})()
