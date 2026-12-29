// 16 kHz mono float samples. The only outbound requests are for static runtime and model bytes.
(() => {
  'use strict'
  const source = document.currentScript?.src || document.baseURI
  const resolve = name => window.asrAsset?.(name) || new URL(name, source).href
  let queue = Promise.resolve()
  async function run(samples, notify) {
    if (!(samples instanceof Float32Array)) throw new Error('需要 16 kHz 单声道录音。')
    if (samples.length < 1600) return ''
    const files=await window.tingjiSpeech.ensure((p,stage)=>{try{notify?.(.35*p,stage)}catch{}})
    const progress = (value,stage) => {try { notify?.(.35+.65*value,stage) } catch {}}
    progress(0,'正在加载本机转写引擎')
    return new Promise((resolveResult, reject) => {
      const assets = {},transfer=[]
      for (const name of ['ort.wasm.min.js','ort-wasm-simd-threaded.wasm','zh0.bin','zh1.bin']) {
        if (files[name]) {
          const original = files[name]
          if (original) {
            const part = original instanceof Uint8Array ? original.slice() : new Uint8Array(original.slice(0))
            assets[name]=part
            transfer.push(part.buffer)
            continue
          }
        }
        assets[name] = resolve(name)
      }
      const worker = new Worker(resolve('asr-worker.js'))
      let settled = false, timer
      function finish(text, err) {
        if (settled) return
        settled = true
        worker.terminate()
        clearTimeout(timer)
        if (err) reject(new Error(err))
        else {
          progress(1,'已完成转写')
          resolveResult(text)
        }
      }
      const resetTimeout = () => {
        clearTimeout(timer)
        timer = setTimeout(() => finish('', '转写等待超时，请让页面保持在前台再试。'),180000)
      }
      worker.onerror = e => finish('', e.message || '浏览器无法启动本地转写，请用新版 Safari、Chrome 或 Edge 再试。')
      worker.onmessageerror = () => finish('', '转写进程中断，请重试。')
      worker.onmessage = ({data}) => {
        resetTimeout()
        if (data.type === 'read') {
          const part = samples.slice(data.from, data.to)
          worker.postMessage({part},[part.buffer])
        } else if (data.type === 'progress') progress(data.value, data.stage)
        else finish(data.text,data.error)
      }
      resetTimeout()
      worker.postMessage({assets,length:samples.length},transfer)
    })
  }
  window.transcribePCM = (pcm,progress) => {
    const done = queue.then(()=>run(pcm,progress))
    queue = done.catch(()=>{})
    return done
  }
})()
