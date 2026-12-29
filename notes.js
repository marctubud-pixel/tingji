/* Offline, extractive Chinese voice notes. No network, storage or model required. */
(function (root) {
  'use strict';

  const groups = [
    ['课程学习', '课程 这节课 听课 课堂 上课 下课 学习笔记 讲课 课程笔记 讲座 科普 课程回顾 案例分析 读书会 这期视频 本期视频 这节视频 这期节目 听播客 本期节目 讲师 知识点 课件 听讲 教程 授课 课上 读书笔记 听书 公开课 网课 笔试 复习 课后 这堂课', '老师 学习 练习 学会 知识 概念 理论 方法 学到 书里 读书 读到 讲到 学了 教材 培训 模型 实验 考试 定义'],
    ['工作会议', '开会 会议 例会 早会 周会 项目进度 项目组 进度会 需求评审 评审会 会议纪要 排期 上线 交付 截止日期 任务分工 负责人 客户反馈 团队同步 方案评审 预算审批 同步进度 工作安排 对齐进度 排班', '工作 同事 客户 产品 项目 预算 方案 负责 进度 讨论 分工 团队 确认 排期 报价 合同 截止 汇报 需求 评审 对接 完成'],
    ['灵感想法', '灵感 创意 点子 有个想法 一个想法 突然想到 我在想 想做一个 想做个 我想做 我想到 可不可以做 如果能做 能不能做 想试着做 小发明 创作构思 脑洞 构思', '设想 如果 能不能 原型 设计 尝试 想到 想法 开发 功能 改进 画面 故事 剧本'],
    ['生活随记', '日记 随记 散步 逛街 做饭 旅行 旅游 晨跑 跑步 锻炼 骑车 健身 睡觉 失眠 起床 周末 公园 逛超市 心情 家里 爸爸 妈妈 孩子 家人 陪伴 早餐 午餐 晚餐 晚饭 吃饭 遛狗 看电影 做梦', '今天早上 回家 出门 吃了 去了 昨晚 朋友 晚上 下午 小区 放松 开心 难过 累了 睡眠 生活 天气 雨天 今天又 感到 感受 感觉 礼物 出去']
  ].map(([name, major, minor]) => ({name, major: major.split(' '), minor: minor.split(' ')}));
  const defaults = groups.map(g => g.name).concat('其他');
  const cjk = /[\u3400-\u9fff]/;
  const end = /[。！？，；、!?;,：:]/;
  const strong = /^(?:第[一二三四五六七八九十\d]+(?:点|个问题|步|项|件事)|首先|其次|最后|接下来|另外|还有一点|还有一个|下一步|总结一下|除此之外|回到正题|今天早上|今天下午|明天|下周|刚才|后来|我们决定|我发现|我打算|我想起|我希望|记得|重点是|结论是|具体来说)/;
  const soft = /^(?:然后|接着|不过|但是|而且|所以|因为|也就是|比如|举个例子|其实|包括|或者|同时|这样|于是|可能是|反而|我觉得|我们可以|这个时候|我想|结果|如果|就可以|才能|还要|除了|需要)/;
  const decider = /决定|重点|结论|关键|记住|记得|注意|发现|安排|下一步|要点|计划|不能|不要|一定|问题|原因|学到|希望|打算|负责|明天|之前|截止|建议|重要|核心|准备|我想/;
  const unimportant = /^(?:嗯+|呃+|喂+|好的?|开始录音|录音结束|大家好|各位好|谢谢大家|今天就到这里|就这样|一二三|测试录音)$/;
  const common = new Set('就是 一个 我们 大家 他们 今天 昨天 然后 这个 那个 现在 时候 如果 还有 可以 还是 第一 第二 最后 一下 第一 第二 因为 所以 里面 非常 自己 知道 应该 起来 怎么 觉得 其实 可能 真的 事情 对于 需要 为什么 看到 这些 作为 什么 想要 已经 一个 当时 没有 希望 首先 其次 第三 说的 也是 这次 之后 一定 记得 今天早上 明天 上午 下午 星期 晚上 刚刚 负责 确认 想到 突然想到 需要 有个想法 一个想法 我想做 我在想 我想到 想做一个 想做个 一些 完成 接下来 出来 然后 然而 下来 这样 进行 提到 继续'.split(' '));
  const keyTerms = '情绪管理 情绪调节 认知行为疗法 心理咨询 心理学 咨询师 来访者 共情 边界感 倾听 依恋 冥想 心理健康 正念 非暴力沟通 沟通技巧 亲子关系 时间管理 项目管理 人工智能 大语言模型 语音识别 语音转文字 语音转写 课程录音 倾听技巧 学习方法 课程设计 用户体验 读书笔记 个人成长 需求分析 用户反馈 数据分析 产品设计 软件开发 电影剪辑 短视频 写作 摄影 睡眠 运动 读书 阅读'.split(' ');
  let wordSegmenter;
  try { wordSegmenter = new Intl.Segmenter('zh-CN',{granularity:'word'}); } catch (_) { /* Older mobile browsers. */ }

  function clean(raw) {
    const s = raw.replace(/\r\n?/g, '\n').replace(/[\u200b\ufeff]/g, '').trim();
    // Join isolated ASR tokens, keep Latin names and numbers intact. A space
    // between two spoken phrases can mark a pause, unlike word-by-word spacing.
    return s.replace(/[^\S\n]+/g, (_,i,t) => {
      const left = t[i-1] || '', right = t[i+_.length] || '';
      if (!left || !right || left==='\n' || right==='\n' || end.test(left) || end.test(right)) return '';
      if (cjk.test(left) && cjk.test(right)) {
        const before = t.slice(Math.max(i-6,0),i), after = t.slice(i+_.length,i+_.length+8);
        if (/^[\u3400-\u9fff]{5,}$/.test(before) && /^[\u3400-\u9fff]{4}/.test(after)) return strong.test(after) ? '。' : '，';
        return '';
      }
      return cjk.test(left) || cjk.test(right) ? '' : ' ';
    }).replace(/(^|[。，、；！？\n])(?:嗯+|呃+)[，、]*/g,'$1')
      .replace(/([\u3400-\u9fff])[,;:!?]/g,m => m[0]+({',':'，',';':'；',':':'：','!':'！','?':'？'})[m[1]]);
  }

  function stop(buffer) {
    if (!buffer || /[。！？!?；;…\.][」』”’）)]*$/.test(buffer)) return buffer;
    return buffer + (/(?:吗|呢|是不是|怎么办|为什么|怎么样|怎么做)$/.test(buffer) ? '？' : '。');
  }

  function split(text) {
    const result = [];
    let pending = '', clause = 0;
    function flush() {
      const line = pending.trim().replace(/[，,、]+$/,'');
      if (/[a-z\d\u3400-\u9fff]/i.test(line)) result.push(stop(line));
      pending=''; clause=0;
    }
    for (let i=0;i<text.length;i++) {
      const c=text[i];
      if (c==='\n') { flush(); continue; }
      if (/[。！？!?；;]/.test(c) || (c==='.' && (!text[i+1] || /\s/.test(text[i+1])))) {
        pending+=c;
        while (i+1<text.length && /[。！？!?；;」』”’）)]/.test(text[i+1])) pending+=text[++i];
        flush(); continue;
      }
      if (c==='，'||c==='、'||c===',') {
        if (pending.length>=42 && c!=='、') flush();
        else {pending+=c;clause=0;}
        continue;
      }
      if (clause>=4 && cjk.test(c) && !/[「“『《（：:]/.test(pending.slice(-1))) {
        const near = text.slice(i,i+10);
        if(clause>=6 && /^(?:[他她它我你]们(?:[曾现决今过将刚后有一就会都能要]|打算|发现)|[我他她](?:特意|专门|发现|觉得|意识到|准备)|这(?:里|里面|其中|一次|个例子)|今天这|再来说|接着说|与此同时|换句话说|从这个)/.test(near)){
          if(pending.length>22&& !/[向给让由是为把看和对]$/.test(pending)) flush();
          else{pending+='，';clause=0}
        } else if(clause>=12 && /^(?:究竟|到底|又是|甚至|而且|包括|还有|分别|其中|那么|所以|至于|一般来说|尤其是|以及|也许|但是|还是|比如说)/.test(near)){pending+='，';clause=0}
        else 
        if ((clause>=6||/^(?:首先|其次|最后|第[一二三四五六七八九十])/.test(near)) && strong.test(near) && !/[在到从和比的把给向于至是]$/.test(pending)) flush();
        else if ((clause>=8 || /^(?:然后|接着)/.test(near)) && soft.test(near)) {
          if (pending.length>=32) flush();
          else {pending+='，';clause=0;}
        } else if (clause>=24 && /^(?:我们|这次|每次|之前|现在|今天|昨天|当时|以前|一直|后来|我[有是看做])/.test(near) && !/[在到从和比的把给向于至是]$/.test(pending)) {
          flush();
        } else if (clause>=23 && /[了吧呀啊呢嘛哦]$/.test(pending) && /[我你他她这那今明再哪还很可并虽只现]/.test(c)) {
          flush();
        }
      }
      pending+=c;
      clause++;
    }
    flush();
    return result;
  }

  function classify(text,names) {
    const normalized = text.toLowerCase().replace(/\s/g,'');
    const custom = names.filter(n=>!defaults.includes(n)).map(n=>[n,n.toLowerCase().replace(/\s/g,'')])
      .filter(([,n])=>{
        if (!n) return false;
        if (/^[a-z0-9]+$/.test(n)) return new RegExp('(?:^|[^a-z0-9])'+n+'(?:$|[^a-z0-9])','i').test(text);
        return normalized.includes(n);
      }).sort((a,b)=>b[1].length-a[1].length);
    if (custom.length) return custom[0][0];
    const intro=normalized.slice(0,32);
    const signals={
      '课程学习':/课程笔记|听课笔记|今天.{0,5}学了|这节课|这堂课|上课.{0,5}老师|老师.{0,4}(?:讲|说)|听了一[节堂]|今天学到|客程笔记/,
      '工作会议':/开会|会议纪要|会意纪要|会议记录|例会|进度会|开个会|周会|晨会|项目复盘/,
      '灵感想法':/突然想到|一个点子|有个点子|有个想法|有一个想法|我在想|灵感|新点子|我想做|做一款|能不能做/,
      '生活随记':/生活随记|今天的日记|记个日记|记录生活|周末.{0,5}家人/
    };
    let best = '其他', high=1.5;
    for (const g of groups) {
      if (names.some(n=>defaults.includes(n)) && !names.includes(g.name)) continue;
      let score = signals[g.name].test(intro) ? 8 : 0;
      for (const list of [g.major,g.minor]) for (const term of list) {
        const i=normalized.indexOf(term);
        if (i<0) continue;
        score+=(list===g.major?4:1)+(i<28 ? .35 : 0)+(normalized.indexOf(term,i+term.length)>=0 ? .45 : 0);
      }
      if (score>high) { best=g.name; high=score; }
    }
    return best;
  }

  const prefix=/^(?:(?:好的|好了|啊那个|嗯+|呃+|大家好|那个|这个|首先|其次|然后|接下来|今天|刚刚|这次|现在|我们|咱们|我|这节课|老师|主要|想要|想|来|再|一起|先|简单|就是|给大家|关于|分享一下|讨论一下|聊一下|记录一下|学习了|讲的是|听了一节|听了一堂|学到了|学了|讲了|讲到|聊聊|谈谈|说说|叫做|主题是|会议主题是|重点是|内容是|第一点是|有个想法|有一个想法|突然想到|一个点子|有个点子|可以做一个|做一个|做个|[，、：:,\s])+)/;
  function label(lines) {
    const pieces=lines.slice(0,5).join('').split(/[。！？，、：；!?;,\n]/).map(s=>s.trim()).filter(Boolean);
    let best='', high=-Infinity;
    for (const [i,p] of pieces.entries()) {
      if (unimportant.test(p)) continue;
      let s=p.replace(/^(?:我)?(?:刚刚|突然)?想到(?:了)?一个(?:新的?)?(?:点子|想法|主意)/,'').replace(prefix,'').replace(/^(?:的|想到一个|想到)(?=.{3})/,'').replace(/(?:课程|课)(?:里|上|中)$/,'课');
      if(/^(?:新?点子|新?想法|新?主意|一个新点子|想到一个新点子)$/.test(s) && pieces.length>1)continue;
      if (s.length<4 || /^和/.test(s)) s=p;
      if(/^(?:我)?(?:突然)?想到(?:了)?一个(?:新)?(?:点子|想法|主意)$/.test(p)&&pieces.length>1)continue;
      if(/^(?:后来|结果|然后|另外|所以|但是|或者|而且|这次|之前|他们|我们)?(?:后来|全都|然后)?(?:[\u3400-\u9fff]{0,6})[了的着和在于与]$/.test(s)&&pieces.length>1) continue;
      const detail=s.match(/^(.{4,18}?)(?:这个课程|这节课|这堂课|这一块|这个话题|这件事情)/);
      if (detail) s=detail[1];
      const book=s.match(/《[^》]{2,20}》/);
      if (book) s=book[0];
      let score=(s.length>=4?3:-2) + (s.length<=20?2:0) + (book?4:0) - .8*i;
      if (/^(?:今天|明天|昨天|下午|上午|早上|晚上|本周|下周|[零一二三四五六七八九十百两0-9点时分半周月日号星期:])+(?:开会|会议|例会)?$/.test(s)) score-=5;
      if(/^(?:还有|而且|甚至|或者|我们|他们|今天这|所以|但是|后来|又是|其中|这里|我专门|我特意)/.test(s))score-=3.6;
      if(/(?:能不能|能否|要不要|怎样|如何|为什么|怎么做|有没有|可不可以|是什么)/.test(s)&&s.length>=7&&s.length<=22){score+=3.6;s=s.replace(/^(?:到底|究竟)/,'');}
      if (/^(?:总结一下|第.点|现在|另外|比如|好的|首先|谢谢|大家好|测试|嗯)/.test(s)) score-=3;
      if (s.length>22) {
        const first=s.slice(0,22);
        let cut=0;
        if (wordSegmenter) for (const it of wordSegmenter.segment(first)) {
          if (it.index>=13 && it.index<=20) cut=it.index;
        }
        s=first.slice(0,cut||19).replace(/[的和与并也在将而又去就把给是让还但\s]+$/,'')+'…';
      }
      if (/^(?:能不能|能否|要不要|可不可以)/.test(s)&&i){
        const parts=pieces[i-1].split('的'), subject=parts[parts.length-1]
        if(parts.length>1 && subject.length>=2 && subject.length<=6 && subject.length+s.length<=22) s=subject+s
      }
      if (score>high) { best=s; high=score; }
    }
    return best || (pieces[0]||'未命名笔记').slice(0,18);
  }

  function extract(lines) {
    const ranked = lines.map((s,i)=>{
      const plain=s.replace(/[。，、！？?！!；;\s]/g,'');
      return {s,i,plain,score: (i===0?1.8:0)+(/^第[一二三四五六七八九十1-9](?:点|个|步|项)/.test(s)?1.7:0)+(decider.test(s)?2.2:0)+
        (plain.length>=8 && plain.length<=70?1.8:0)+(/[\d一二三四五六七八九]+[点月日号时分周]/.test(s) ? .5 : 0)-
        (unimportant.test(plain)?10:0)};
    }).sort((a,b)=>b.score-a.score||a.i-b.i);
    const selected=[];
    const count = lines.length<=3 ? 1 : lines.length<=6 ? 2 : 3;
    for (const item of ranked) {
      if (/^(?:而且|甚至|或者|还有|他们|然后|不过|可是|但是|所以)/.test(item.plain)||item.plain.length>65 || item.score<0 || !item.plain || selected.some(v=>v.plain.includes(item.plain)||item.plain.includes(v.plain))) continue;
      selected.push(item);
      if (selected.length===count) break;
    }
    return selected.sort((a,b)=>a.i-b.i).map(v=>v.s).join('\n') || lines[0] || '';
  }

  function paragraphs(lines,title) {
    const groups=[];
    let part=[],size=0;
    for (const line of lines) {
      if (part.length && (size+line.length>110 || (size>=42 && strong.test(line)) || part.length>=5)) {
        groups.push(part);part=[];size=0;
      }
      part.push(line);size+=line.length;
    }
    if (part.length) groups.push(part);
    const headings = lines.join('').length>=280;
    const used=new Set([title]);
    return groups.map(g=>{
      const text=g.join(''),sub=headings && text.length>=55 ? label(g) : '';
      if (!sub || used.has(sub) || sub.length<4) return text;
      used.add(sub);
      return '「'+sub+'」\n'+text;
    }).join('\n\n');
  }

  function keywords(text,title,category) {
    const freq = new Map(), list=[];
    const pool=keyTerms.concat(...groups.map(g=>g.major.concat(g.minor)));
    for (const w of pool) if (text.includes(w) && !common.has(w)) freq.set(w,2+Math.min(w.length,7));
    for (const w of text.match(/[A-Za-z][A-Za-z0-9+#]{1,19}/g)||[]) {
      if (!/^(the|of|and|in|with|is|it|to|on|an|my|we|for)$/i.test(w)) freq.set(w,(freq.get(w)||3)+1);
    }
    if (wordSegmenter) for (const it of wordSegmenter.segment(text.slice(0,8000))) {
      const w=it.segment;
      if (!it.isWordLike || !cjk.test(w) || w.length<2 || w.length>8 || common.has(w)) continue;
      freq.set(w,(freq.get(w)||0)+1);
    }
    for (const [w,n] of freq) freq.set(w,n+(title.includes(w)?3:0));
    for (const [w,n] of [...freq].sort((a,b)=>b[1]-a[1] || b[0].length-a[0].length)) {
      if (n<2 || w===category || list.some(k=>k.includes(w)||w.includes(k))) continue;
      list.push(w);
      if (list.length>=4) break;
    }
    return list;
  }

  root.makeNote = function makeNote(text,categories) {
    const names = Array.isArray(categories) ? categories.filter(n=>typeof n==='string').map(n=>n.trim()).filter(Boolean) : [];
    const raw = typeof text==='string' ? text.trim() : '';
    const lines = split(clean(raw).replace(/。(?=而且|甚至|或者|并且|以及)/g,'，'));
    const normalized=lines.join('');
    const title=label(lines), category=classify(normalized,names.length ? names : defaults);
    return {title,body:paragraphs(lines,title),summary:extract(lines),category,tags:keywords(normalized,title,category)};
  };
})(window);
