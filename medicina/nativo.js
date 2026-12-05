/* =====================================================================
   VISTAS NATIVAS (formato novo) — renderizam abas a partir do data.js
   que as páginas "Central" já publicam (window.UC). Nenhum conteúdo novo:
   só uma forma nova de mostrar os mesmos dados.
   Vistas: raiox · resumo · tabela · provas · abcd · pegadinhas · esquemas · aulas · flashcards · fluxo
   ===================================================================== */
(function () {
  const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const strip = h => String(h ?? "").replace(/<[^>]+>/g, "");
  const norm = s => strip(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const spNum = s => String(s).replace(/\D/g, "") || String(s);
  const LET = "ABCDEFGH";

  /* ---------- carregar data.js uma vez por arquivo ---------- */
  const cache = {}, loading = {};
  function loadScript(src) {
    return new Promise((ok, bad) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => bad(new Error("não carregou " + src)); document.head.appendChild(s); });
  }
  function loadData(src) {
    if (cache[src]) return Promise.resolve(cache[src]);
    if (loading[src]) return loading[src];
    const prev = window.UC;
    loading[src] = loadScript(src).then(() => { cache[src] = window.UC; window.UC = prev; return cache[src]; });
    return loading[src];
  }

  /* ---------- progresso (vem do shell) ---------- */
  let ST = null, SAVE = () => {};
  function prog(ns) { ST.nat = ST.nat || {}; return (ST.nat[ns] = ST.nat[ns] || { r: {}, mark: {}, f: {} }); }

  /* ---------- componentes ---------- */
  const chipRow = (label, opts, sel, key, multi) => `
    <div class="nv-frow"><span class="nv-flabel">${esc(label)}</span>
      ${opts.map(o => `<button class="chip sm" data-f="${key}" data-v="${esc(o.v)}" aria-pressed="${multi ? sel.includes(String(o.v)) : String(sel) === String(o.v)}">${esc(o.l)}${o.n != null ? `<span class="kind">${o.n}</span>` : ""}</button>`).join("")}
    </div>`;
  const spOpts = (arr, get) => [...new Set(arr.map(get))].filter(v => v !== "" && v != null).sort((a, b) => (+spNum(a) || 99) - (+spNum(b) || 99)).map(v => ({ v: String(v), l: /^\d+$/.test(String(v)) ? "SP" + v : String(v), n: arr.filter(x => String(get(x)) === String(v)).length }));

  /* =====================================================================
     QUIZ (provas antigas e ABCD) — uma por vez, estudo/prova, rodadas
     ===================================================================== */
  function quiz(el, ctx, cfg) {
    const P = prog(cfg.ns);
    /* inline (embaixo da tela da aula): mesmo progresso (acertos, marcadas) da aba de questões, mas filtros próprios, não salvos */
    const DEF = { sp: [], tu: [], tema: "", tipo: "", sit: "todas", rep: false, mode: "estudo", n: 10, q: "" };
    const F = cfg.inline ? Object.assign(DEF, { n: 0 }) : (P.f = Object.assign(DEF, P.f));
    const pre = cfg.inline ? { ids: cfg.ids, start: true } : (ctx.preset || null);
    let idsF = pre && pre.ids ? pre.ids : null;
    if (pre) Object.assign(F, { sp: [], tu: [], tema: "", tipo: "", sit: "todas", rep: false, q: "" }, pre.f || {});
    const qMatch = (q) => { if (!F.q) return true; const t = norm(q.enun + " " + (q.itens || []).join(" ") + " " + (q.alts || []).join(" ") + " " + (q.q || "") + " " + (q.o || []).map(x => x[0]).join(" ") + " " + (q.gab || "") + " " + (q.tema || "")); return F.q.split("|").some(k => k && t.includes(norm(k))); };
    let round = null; // {list, i, ans:{id:{pick, ok}}, revealed}

    function pool() {
      return cfg.items.filter(q =>
        (!F.sp.length || F.sp.includes(String(q.sp))) &&
        (!F.tu.length || (q.tus || []).some(t => F.tu.includes(t))) &&
        (!F.tema || q.tema === F.tema) &&
        (!F.tipo || q.grupo === F.tipo) &&
        (!F.rep || (q.rep || (q.tus || []).length) > 1) && qMatch(q) &&
        (!idsF || idsF.includes(q.id)) &&
        (F.sit === "todas" || (F.sit === "nao" && !P.r[q.id]) || (F.sit === "errei" && P.r[q.id] === "err") || (F.sit === "marcadas" && P.mark[q.id])));
    }

    function drawSetup() {
      const pl = pool();
      const done = cfg.items.filter(q => P.r[q.id]).length, ok = cfg.items.filter(q => P.r[q.id] === "ok").length;
      el.innerHTML = `<div class="nv-wrap">
        <div class="nv-stats">
          <div><b>${cfg.items.length}</b><span>questões</span></div>
          <div><b>${done}</b><span>feitas</span></div>
          <div><b>${done ? Math.round(ok / done * 100) + "%" : "–"}</b><span>acertos</span></div>
          <div><b>${Object.keys(P.mark).length}</b><span>marcadas</span></div>
        </div>
        ${idsF ? `<section class="nv-card nv-preset"><span>Só as <b>${pool().length}</b> questões de <b>${esc(pre && pre.label || "uma seleção")}</b></span><button class="link" id="nvAll">ver todas as questões</button></section>` : ""}
        <section class="nv-card nv-filters">
          ${cfg.busca ? `<div class="nv-frow"><input type="search" id="nvQ" placeholder="Buscar nas questões (ex.: nitrofurantoína)" value="${esc(F.q.includes("|") ? F.q.split("|")[0] : F.q)}" aria-label="Buscar"></div>` : ""}
          ${(o => o.length ? chipRow(cfg.spLabel || "SP", o, F.sp, "sp", true) : "")(spOpts(cfg.items, q => q.sp))}
          ${cfg.turmas ? chipRow(cfg.tuLabel || "Turma", cfg.turmas.map(t => ({ v: t, l: t, n: cfg.items.filter(q => (q.tus || []).includes(t)).length })), F.tu, "tu", true) : ""}
          ${cfg.temas ? `<div class="nv-frow"><span class="nv-flabel">Tema</span><select id="nvTema"><option value="">Todos os temas</option>${cfg.temas.map(t => `<option ${F.tema === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
            ${cfg.grupos ? `<select id="nvTipo"><option value="">Objetivas e discursivas</option>${cfg.grupos.map(t => `<option ${F.tipo === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>` : ""}</div>` : ""}
          ${chipRow("Situação", [{ v: "todas", l: "Todas" }, { v: "nao", l: "Não feitas" }, { v: "errei", l: "Errei" }, { v: "marcadas", l: "Marcadas" }], F.sit, "sit", false)}
          ${cfg.turmas && !cfg.noRep ? `<label class="nv-toggle"><input type="checkbox" id="nvRep" ${F.rep ? "checked" : ""}> Só as que caíram em mais de uma turma</label>` : ""}
        </section>
        <section class="nv-card nv-start">
          <div class="nv-frow">
            <span class="nv-flabel">Modo</span>
            <button class="chip sm" data-m="estudo" aria-pressed="${F.mode === "estudo"}">Estudo · vê a resposta na hora</button>
            <button class="chip sm" data-m="prova" aria-pressed="${F.mode === "prova"}">Prova · correção no fim</button>
          </div>
          <div class="nv-frow"><span class="nv-flabel">Rodada</span>
            ${[5, 10, 15, 0].map(n => `<button class="chip sm" data-n="${n}" aria-pressed="${F.n === n}">${n || "Todas"}</button>`).join("")}
          </div>
          <div class="nv-frow" style="justify-content:space-between">
            <span><b>${pl.length}</b> questões com esses filtros</span>
            <button class="btn-pri" id="nvGo" ${pl.length ? "" : "disabled"}>Começar ${idsF ? pl.length : Math.min(pl.length, F.n || pl.length)} questões</button>
          </div>
        </section>
      </div>`;
      el.querySelectorAll("[data-f]").forEach(b => b.onclick = () => {
        const k = b.dataset.f, v = b.dataset.v;
        if (Array.isArray(F[k])) F[k] = F[k].includes(v) ? F[k].filter(x => x !== v) : F[k].concat(v); else F[k] = v;
        SAVE(); drawSetup();
      });
      el.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { F.mode = b.dataset.m; SAVE(); drawSetup(); });
      el.querySelectorAll("[data-n]").forEach(b => b.onclick = () => { F.n = +b.dataset.n; SAVE(); drawSetup(); });
      const t = el.querySelector("#nvTema"); if (t) t.onchange = () => { F.tema = t.value; SAVE(); drawSetup(); };
      const g = el.querySelector("#nvTipo"); if (g) g.onchange = () => { F.tipo = g.value; SAVE(); drawSetup(); };
      const r = el.querySelector("#nvRep"); if (r) r.onchange = () => { F.rep = r.checked; SAVE(); drawSetup(); };
      const qi = el.querySelector("#nvQ"); if (qi) qi.onchange = () => { F.q = qi.value.trim(); SAVE(); drawSetup(); };
      const al = el.querySelector("#nvAll"); if (al) al.onclick = () => { idsF = null; drawSetup(); };
      el.querySelector("#nvGo").onclick = () => {
        const list = (cfg.keepOrder && (idsF || F.mode === "prova") ? pl : shuffle(pl)).slice(0, idsF ? pl.length : (F.n || pl.length)).map(q => cfg.prep ? cfg.prep(q) : q);
        round = { list, i: 0, ans: {}, mode: F.mode };
        drawQ();
      };
    }
    function startNow() { el.querySelector("#nvGo")?.click(); }

    function record(q, ok) {
      P.r[q.id] = ok ? "ok" : "err"; SAVE();
    }

    function drawQ() {
      const q = round.list[round.i], a = round.ans[q.id], study = round.mode === "estudo";
      const show = a && study;
      const bar = round.list.map((x, i) => { const r = round.ans[x.id]; return `<i class="${i === round.i ? "cur" : r ? (study ? (r.ok ? "ok" : "err") : "done") : ""}"></i>`; }).join("");
      const opts = q.opts.length ? q.opts.map((o, i) => {
        let cls = "";
        if (show) { if (o.ok) cls = "ok"; else if (a.pick === i) cls = "err"; }
        else if (a && !study && a.pick === i) cls = "picked";
        return `<button class="nv-opt ${cls}" data-o="${i}" ${a && study ? "disabled" : ""}><b>${LET[i]}</b><span>${o.html}${show && o.why ? `<small class="why">${o.why}</small>` : ""}</span></button>`;
      }).join("") : "";
      el.innerHTML = `<div class="nv-wrap">
        <div class="nv-qtop">${cfg.inline ? `<span class="nv-flabel">Questões desta tela</span>` : `<button class="link" id="nvBack">← Filtros</button>`}<span>${round.i + 1} de ${round.list.length}${cfg.inline ? "" : " · modo " + round.mode}</span></div>
        <div class="nv-bar">${bar}</div>
        <article class="nv-card nv-q">
          <div class="nv-tags">${q.tags.map(t => `<span class="tag ${t.c || ""}">${esc(t.l)}</span>`).join("")}</div>
          <div class="nv-enun">${q.enun}</div>
          ${q.itens && q.itens.length ? `<ol class="nv-itens">${q.itens.map(x => `<li>${x}</li>`).join("")}</ol>` : ""}
          ${q.opts.length ? `<div class="nv-opts">${opts}</div>` : `
            <textarea class="nv-disc" id="nvDisc" placeholder="Escreva sua resposta (opcional) e depois veja o gabarito" ${a ? "disabled" : ""}>${esc(a?.txt || "")}</textarea>
            ${!a ? `<button class="btn" id="nvGab">Ver gabarito</button>` : ""}
            ${round.reveal === q.id && !a ? `<div class="nv-expl"><b>Gabarito:</b> ${q.gab}${q.com ? `<p>${q.com}</p>` : ""}</div>
              <div class="nv-frow"><span>Como foi?</span><button class="btn ok" data-self="1">Acertei</button><button class="btn err" data-self="0">Errei</button></div>` : ""}`}
          ${show ? `<div class="nv-expl ${a.ok ? "ok" : "err"}"><b>${a.ok ? "Certo." : "Errado."}</b> ${q.opts.length ? "Gabarito: " + q.gabLabel + "." : ""} ${q.opts.length && q.com ? `<p>${q.com}</p>` : !q.opts.length ? `<p>Gabarito: ${q.gab}</p>${q.com ? `<p>${q.com}</p>` : ""}` : ""}
            ${(q.pg && q.pg.length && cfg.resumoTab) || (q.drugs && q.drugs.length) ? `<div class="nv-links">${cfg.resumoTab ? (q.pg || []).slice(0, 2).map(p => `<button class="link" data-pg="${p}">Resumo p.${p} →</button>`).join("") : ""}${(q.drugs || []).map(d => `<button class="link" data-tb="${esc(d.s)}">${esc(d.s)} na tabela →</button>`).join("")}</div>` : ""}${q.tabLinks && q.tabLinks.length ? `<div class="nv-links">${q.tabLinks.map(l => `<button class="link" data-tab="${l.tab}" data-page="${l.page}" data-item="${l.item || 0}">${esc(l.label)} →</button>`).join("")}</div>` : ""}${aulaRefs(q).length ? `<div class="nv-links nv-aulalinks">${aulaRefs(q).map((r, j) => `<button class="link" data-au="${j}">Rever na aula: ${esc(r.D.telas[r.k].t)} →</button>`).join("")}</div>` : ""}</div>` : ""}
          <div class="nv-frow nv-actions">
            <button class="btn" id="nvMark" aria-pressed="${!!P.mark[q.id]}">${P.mark[q.id] ? "Marcada para revisar" : "Marcar para revisar"}</button>
            ${a || (!q.opts.length && round.reveal === q.id && a) ? "" : ""}
            ${a ? `<button class="btn-pri" id="nvNext">${round.i + 1 < round.list.length ? "Próxima →" : "Ver resultado"}</button>` : ""}
          </div>
        </article>
      </div>`;
      const bk = el.querySelector("#nvBack"); if (bk) bk.onclick = () => { round = null; idsF = null; drawSetup(); };
      el.querySelector("#nvMark").onclick = () => { if (P.mark[q.id]) delete P.mark[q.id]; else P.mark[q.id] = 1; SAVE(); drawQ(); };
      el.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
        if (a && study) return;
        const i = +b.dataset.o, ok = !!q.opts[i].ok;
        round.ans[q.id] = { pick: i, ok }; record(q, ok);
        if (!study) { next(); return; }
        drawQ();
      });
      const g = el.querySelector("#nvGab"); if (g) g.onclick = () => { round.reveal = q.id; round.txt = el.querySelector("#nvDisc").value; drawQ(); };
      el.querySelectorAll("[data-self]").forEach(b => b.onclick = () => {
        const ok = b.dataset.self === "1"; round.ans[q.id] = { ok, txt: round.txt }; record(q, ok); drawQ();
      });
      bindPg(el, ctx);
      el.querySelectorAll("[data-tb]").forEach(b => b.onclick = () => ctx.openView("tabela", { q: b.dataset.tb }));
      el.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => ctx.openTab(b.dataset.tab, { page: +b.dataset.page, item: +b.dataset.item || 0 }));
      el.querySelectorAll("[data-au]").forEach(b => b.onclick = () => aulaPop(aulaRefs(q)[+b.dataset.au], ctx));
      const n = el.querySelector("#nvNext"); if (n) n.onclick = next;
      if (!cfg.inline) { el.scrollTop = 0; el.closest(".viewer")?.scrollTo?.(0, 0); }
    }
    function aulaRefs(q) { return (cfg.aulaMap && cfg.aulaMap[q.id]) || []; }
    function next() { if (round.i + 1 < round.list.length) { round.i++; drawQ(); } else drawEnd(); if (cfg.inline) el.scrollIntoView({ block: "start", behavior: "smooth" }); }

    function drawEnd() {
      const tot = round.list.length, ok = round.list.filter(q => round.ans[q.id]?.ok).length;
      el.innerHTML = `<div class="nv-wrap">
        <section class="nv-card nv-end"><div class="nv-big">${ok}<small>/${tot}</small></div><p>${Math.round(ok / tot * 100)}% de acertos nesta rodada.</p>
          <div class="nv-frow">${cfg.inline ? `<button class="btn" id="nvAgain">Refazer as desta tela</button>${cfg.next ? `<button class="btn-pri" id="nvNextTela">Próxima tela →</button>` : ""}` : `<button class="btn-pri" id="nvAgain">Nova rodada</button><button class="btn" id="nvBack">Voltar aos filtros</button>`}</div></section>
        <section class="nv-card"><h3>Revisar a rodada</h3>
          ${round.list.map((q, i) => { const r = round.ans[q.id]; return `<button class="nv-revrow" data-i="${i}"><span class="dot ${r?.ok ? "ok" : "err"}"></span><span>${esc(q.tags[0]?.l || "")}</span><span class="txt">${esc(strip(q.enun).slice(0, 110))}</span></button>`; }).join("")}
        </section></div>`;
      el.querySelector("#nvAgain").onclick = () => { if (cfg.inline) { begin(); return; } round = null; drawSetup(); el.querySelector("#nvGo")?.click(); };
      const bk = el.querySelector("#nvBack"); if (bk) bk.onclick = () => { round = null; drawSetup(); };
      const nt = el.querySelector("#nvNextTela"); if (nt) nt.onclick = () => cfg.next();
      el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { round.mode = "estudo"; round.i = +b.dataset.i; drawQ(); });
    }
    /* inline: começa direto, na ordem da tela, modo estudo */
    function begin() { round = { list: pool().map(q => cfg.prep ? cfg.prep(q) : q), i: 0, ans: {}, mode: "estudo" }; drawQ(); }
    if (cfg.inline) { begin(); return; }
    drawSetup();
    if (pre && pre.start) startNow();
  }

  /* ---------- links questão → tabela ---------- */
  function drugLinks(drugs, text) {
    if (!drugs) return [];
    const t = norm(text);
    return drugs.filter(d => String(d.k || "").split("|").some(k => k.length > 3 && t.includes(k))).slice(0, 2);
  }

  /* ---------- montar questões no formato do quiz ---------- */
  /* selo = de onde veio a resposta. Um banco pode trazer os próprios rótulos em UC.selos (ex.: 6º período). */
  const SELOS = { OF: { l: "gabarito oficial", c: "ok" }, IN: { l: "gabarito inferido", c: "warn" }, AB: { l: "anulada/aberta", c: "warn" } };
  function prepBanco(q, selos) {
    const set = String(q.gab || "").replace(/[^A-H]/g, "").split("");
    const objective = q.alts && q.alts.length;
    const selo = (selos || SELOS)[q.selo || ""], reps = q.rep || (q.tus || []).length;
    return {
      id: q.id, sp: q.sp, tus: q.tus, tema: q.tema,
      tags: [{ l: q.prova }, { l: q.tema }, { l: q.tipo }].concat(selo ? [selo] : []).concat(q.incerta ? [{ l: "resposta incerta", c: "warn" }] : []).concat(reps > 1 ? [{ l: "caiu " + reps + "×", c: "hot" }] : []),
      enun: q.enun, itens: q.itens,
      opts: objective ? q.alts.map((h, i) => ({ html: h, ok: set.includes(LET[i]), why: (q.tr || {})[LET[i]] || "" })) : [],
      gab: q.gab, gabLabel: set.join(" ou "), com: q.com, pg: q.pg, tabLinks: q.tabLinks
    };
  }
  function prepAbcd(q) {
    const o = shuffle(q.o);
    const ci = o.findIndex(x => x[1]);
    return {
      id: q.id, sp: q.sp,
      tags: [{ l: "SP" + q.sp }, q.tag === "caiu" ? { l: "já caiu", c: "hot" } : { l: "da aula" }].concat(q.ref ? [{ l: q.ref }] : []),
      enun: q.q, itens: [],
      opts: o.map(x => ({ html: x[0], ok: !!x[1], why: x[2] })),
      gabLabel: LET[ci], com: "", pg: q.pg, tabLinks: q.tabLinks
    };
  }

  /* =====================================================================
     VISTAS
     ===================================================================== */
  const V = {};
  const bindPg = (el, ctx) => el.querySelectorAll("[data-pg]").forEach(b => b.onclick = () => (b.dataset.it ? ctx.openTab("resumo", { page: +b.dataset.pg, item: +b.dataset.it }) : ctx.openResumo(+b.dataset.pg)));

  V.provas = (el, U, ctx, item) => {
    const order = t => /^PM/.test(t) ? 100 + (+t.replace(/\D/g, "") || 99) : (+t.replace(/\D/g, "") || 200);
    const turmas = U.turmas || [...new Set(U.banco.flatMap(q => q.tus || []))].sort((a, b) => order(a) - order(b));
    const items = U.banco.map(q => Object.assign({}, q, { grupo: q.alts && q.alts.length ? "Só objetivas" : "Só discursivas" }));
    const run = aulaMap => quiz(el, ctx, { ns: ctx.ns + ":provas", items, turmas, tuLabel: U.tuLabel, temas: U.temas || [...new Set(U.banco.map(q => q.tema))], grupos: ["Só objetivas", "Só discursivas"], busca: true, resumoTab: true, aulaMap,
      prep: q => Object.assign(prepBanco(q, U.selos), { drugs: drugLinks(U.drugs, q.enun + " " + (q.itens || []).join(" ") + " " + (q.alts || []).join(" ") + " " + (q.gab || "")) }) });
    const aulas = (item && item.aulas) || [];
    if (!aulas.length) { run(null); return; }
    /* questão → telas da aula da SP (U.ref = {id: [k, ...]}, as telas onde ela está grifada primeiro) */
    Promise.all(aulas.map(a => loadData(a.data).then(D => ({ a, D })).catch(() => null))).then(L => {
      const map = {};
      L.filter(Boolean).forEach(({ a, D }) => Object.entries(D.ref || {}).forEach(([id, ks]) => ks.forEach(k => (map[id] = map[id] || []).push({ a, D, k }))));
      Object.keys(map).forEach(id => { map[id] = map[id].slice(0, 2); });
      run(map);
    });
  };

  V.abcd = (el, U, ctx) => {
    const items = U.abcd.map(q => Object.assign({}, q));
    quiz(el, ctx, { ns: ctx.ns + ":abcd", items, busca: true, resumoTab: true,
      prep: q => Object.assign(prepAbcd(q), { drugs: drugLinks(U.drugs, q.q + " " + q.o.map(x => x[0]).join(" ")) }) });
  };

  V.tabela = (el, U, ctx) => {
    const P = prog(ctx.ns + ":tabela");
    const F = P.f = Object.assign({ sp: "", g: "", q: "", hot: false, compact: false }, P.f);
    if (ctx.preset && ctx.preset.q != null) Object.assign(F, { sp: "", g: "", hot: false, q: ctx.preset.q });
    const grupos = [...new Set(U.drugs.map(d => d.g))];
    function draw() {
      const list = U.drugs.filter(d => (!F.sp || d.sp === F.sp) && (!F.g || d.g === F.g) && (!F.hot || d.nb > 0) && (!F.q || norm(d.n + " " + d.g + " " + d.mec + " " + d.ind).includes(norm(F.q))));
      el.innerHTML = `<div class="nv-wrap wide">
        <section class="nv-card nv-filters">
          <div class="nv-frow">
            <input type="search" id="tq" placeholder="Buscar fármaco, classe, indicação…" value="${esc(F.q)}" aria-label="Buscar">
            <select id="tg"><option value="">Todas as classes</option>${grupos.map(g => `<option ${F.g === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>
            <button class="chip sm" id="th" aria-pressed="${F.hot}">Só os que caíram</button>
            <span class="nv-seg"><button class="chip sm" data-c="0" aria-pressed="${!F.compact}">Completa</button><button class="chip sm" data-c="1" aria-pressed="${F.compact}">Compacta</button></span>
          </div>
          ${chipRow("SP", [{ v: "", l: "Todas" }].concat(spOpts(U.drugs, d => d.sp)), F.sp, "sp", false)}
        </section>
        <div class="nv-count">${list.length} fármacos</div>
        ${F.compact ? `<div class="nv-compact">${list.map(d => `<div class="nv-cd"><b>${esc(d.n)}</b><span class="g">${esc(d.g)} · ${esc(d.sp)}</span><span>${d.ds}</span>${d.nb ? `<span class="tag hot">caiu ${d.nb}×</span>` : ""}</div>`).join("")}</div>` : `
        <div class="nv-tablebox"><table class="nv-table">
          <thead><tr><th>Fármaco</th><th>Mecanismo</th><th>Dose</th><th>Indicação</th><th>Atenção</th><th>SUS</th></tr></thead>
          <tbody>${list.map(d => `<tr><td><b>${esc(d.n)}</b><div class="g">${esc(d.g)} · ${esc(d.sp)}</div>${d.nb ? `<span class="tag hot">caiu ${d.nb}×</span>` : ""}<div class="nv-qlinks">${d.nb ? `<button class="link" data-dq="${esc(d.k)}" data-w="provas">${d.nb} nas provas →</button>` : ""}${d.na ? `<button class="link" data-dq="${esc(d.k)}" data-w="abcd">${d.na} no treino →</button>` : ""}</div></td><td>${d.mec}</td><td>${d.ds}</td><td>${d.ind}</td><td>${d.ea}</td><td>${esc(d.sus || "")}</td></tr>`).join("")}</tbody>
        </table></div>`}
      </div>`;
      const tq = el.querySelector("#tq"); tq.oninput = () => { F.q = tq.value; SAVE(); const pos = tq.selectionStart; draw(); const n = el.querySelector("#tq"); n.focus(); n.setSelectionRange(pos, pos); };
      el.querySelector("#tg").onchange = e => { F.g = e.target.value; SAVE(); draw(); };
      el.querySelector("#th").onclick = () => { F.hot = !F.hot; SAVE(); draw(); };
      el.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { F.compact = b.dataset.c === "1"; SAVE(); draw(); });
      el.querySelectorAll("[data-f=sp]").forEach(b => b.onclick = () => { F.sp = b.dataset.v; SAVE(); draw(); });
      el.querySelectorAll("[data-dq]").forEach(b => b.onclick = () => ctx.openView(b.dataset.w, { f: { q: b.dataset.dq }, start: false }));
    }
    draw();
  };

  V.pegadinhas = (el, U, ctx) => {
    const P = prog(ctx.ns + ":peg");
    const F = P.f = Object.assign({ sp: "", all: false }, P.f);
    let open = {};
    function draw() {
      const list = U.peg.filter(p => !F.sp || p.sp === F.sp);
      el.innerHTML = `<div class="nv-wrap">
        <section class="nv-card nv-filters">
          ${chipRow("SP", [{ v: "", l: "Todas" }].concat(spOpts(U.peg, p => p.sp)), F.sp, "sp", false)}
          <label class="nv-toggle"><input type="checkbox" id="pa" ${F.all ? "checked" : ""}> Mostrar todas as correções</label>
        </section>
        <p class="nv-hint">Cada cartão traz uma frase <b>falsa</b> que já apareceu em prova. Pense no erro antes de abrir.</p>
        <div class="nv-pegs">${list.map((p, i) => `<article class="nv-peg">
          <div class="f"><span class="tag err">frase falsa</span> ${p.p}</div>
          ${F.all || open[i] ? `<div class="v"><span class="tag ok">o certo</span> ${p.v}</div><div class="e">${esc(p.e)} · ${esc(p.sp)}</div>` : `<button class="btn" data-i="${i}">Ver correção</button>`}
        </article>`).join("")}</div></div>`;
      el.querySelectorAll("[data-f=sp]").forEach(b => b.onclick = () => { F.sp = b.dataset.v; open = {}; SAVE(); draw(); });
      el.querySelector("#pa").onchange = e => { F.all = e.target.checked; SAVE(); draw(); };
      el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { open[b.dataset.i] = 1; draw(); });
    }
    draw();
  };

  V.vespera = (el, U, ctx, item) => {
    const T = window.UC_TRUQUES || [];
    const refs = p => (String(p.e).match(/T\d+|PM/g) || []).length;
    const topPeg = U.peg.slice().sort((a, b) => refs(b) - refs(a)).slice(0, 10);
    const P = prog(ctx.ns + ":provas");
    const errs = Object.values(P.r || {}).filter(v => v === "err").length;
    const sims = item.sims || [{ l: "Simulado relâmpago · 15 da T10 e T11", view: "provas", f: { tu: ["T10", "T11"], mode: "prova", n: 15 } }, { l: "Rodada ABCD de 10", view: "abcd", f: { mode: "estudo", n: 10 } }];
    const first = h => { const c = String(h || "").replace(/<[^>]+>/g, "").split(/ · |; |\. /)[0]; return c.length > 140 ? c.slice(0, 138) + "…" : c; };
    el.innerHTML = `<div class="nv-wrap wide">
      <section class="nv-card nv-hero"><div><h3>Véspera</h3><p>${esc(item.hero || "Para a manhã da prova: um simulado curto no formato da sua turma, o que mais cai, como ela engana, as doses que ela pede e a tabela numa tela.")}</p></div>
        <div class="nv-frow">${sims.map((s, i) => `<button class="${i ? "btn" : "btn-pri"}" data-sim="${i}">${esc(s.l)}</button>`).join("")}<button class="btn" data-go="err">Refazer as que errei (${errs})</button></div></section>
      <div class="nv-2col">
        <section class="nv-card"><h3>O que mais cai</h3><div class="nv-top">${(U.res.top || []).map(t => `<button class="nv-toprow" data-pg="${t.p}" data-it="${t.it == null ? "" : t.it}"><span class="n">${t.n}×</span><span class="t">${esc(t.t)}${t.star ? " ★" : ""}</span><span class="p">p.${t.p} →</span></button>`).join("")}</div></section>
        <section class="nv-card"><h3>Doses que ela já pediu</h3><p class="nv-hint">Discursiva = fármaco + dose + posologia (+ tempo).</p><div class="nv-tablebox"><table class="nv-table" style="min-width:0"><tbody>${U.rx.doses.map(d => `<tr><td><b>${esc(d[0])}</b></td><td>${esc(d[1])}<div class="g">${esc(d[2])}</div></td></tr>`).join("")}</tbody></table></div></section>
      </div>
      ${T.length ? `<section class="nv-card"><h3>Como ela engana</h3><div class="nv-tricks">${T.map(t => `<div class="nv-trick"><b>${t.h}</b><p>${t.p}</p><div class="sw">${t.x.map(([a, b]) => `<span><s>${esc(a)}</s>${b ? " → " + esc(b) : ""}</span>`).join("")}</div></div>`).join("")}</div></section>` : ""}
      <section class="nv-card"><h3>As 10 pegadinhas mais repetidas</h3><div class="nv-pegs">${topPeg.map(p => `<article class="nv-peg"><div class="f"><span class="tag err">falsa</span> ${esc(p.p)}</div><div class="v"><span class="tag ok">o certo</span> ${esc(p.v)}</div><div class="e">${esc(p.sp)} · ${esc(p.e)}</div></article>`).join("")}</div></section>
      <section class="nv-card"><h3>Tabela compacta</h3><div class="nv-compact">${U.drugs.map(d => `<div class="nv-cd"><b>${esc(d.s)}</b><span>${esc(first(d.ds))}</span></div>`).join("")}</div></section>
    </div>`;
    bindPg(el, ctx);
    el.querySelectorAll("[data-go]").forEach(b => b.onclick = () => {
      ctx.openView("provas", { f: { sit: "errei", mode: "estudo", n: 0 }, start: true });
    });
    el.querySelectorAll("[data-sim]").forEach(b => b.onclick = () => { const s = sims[+b.dataset.sim]; ctx.openView(s.view || "provas", { f: s.f, start: true }); });
  };

  V.pdf = (el, U, ctx, item) => V.resumo(el, U, ctx, item);

  V.esquemas = (el, U) => {
    el.innerHTML = `<div class="nv-wrap wide"><div class="nv-figs">${U.expl.map(f => `<figure class="fig"><div class="pl">${f.svg}</div><figcaption><span class="tag">${/^\d+$/.test(String(f.sp)) ? "SP" + f.sp : esc(f.sp)}</span> ${esc(f.cap || "")}</figcaption></figure>`).join("")}</div></div>`;
  };

  V.aulas = (el, U, ctx, item) => {
    let q = "";
    const fil = item && item.filtro, base = fil ? U.aulas.filter(a => a.g.includes(fil)) : U.aulas;   /* filtro: só os grupos que contêm o texto (ex.: "aula antiga") */
    const nome = g => fil ? g.replace(" · " + fil, "") : g;
    function draw() {
      const list = base.filter(a => !q || norm(a.x + " " + a.g).includes(norm(q)));
      const groups = [...new Set(list.map(a => a.g))];
      el.innerHTML = `<div class="nv-wrap">
        <section class="nv-card nv-filters"><div class="nv-frow"><input type="search" id="aq" placeholder="Buscar nas frases ${fil ? "das " + esc(fil) + "s" : "das aulas"}" value="${esc(q)}" aria-label="Buscar"><span class="nv-count" style="margin:0">${list.length} frases</span></div></section>
        ${groups.map(g => `<section class="nv-card"><h3>${esc(nome(g))}</h3><ul class="nv-aulas">${list.filter(a => a.g === g).map(a => `<li>${a.x}</li>`).join("")}</ul></section>`).join("")}
      </div>`;
      const i = el.querySelector("#aq"); i.oninput = () => { q = i.value; const p = i.selectionStart; draw(); const n = el.querySelector("#aq"); n.focus(); n.setSelectionRange(p, p); };
    }
    draw();
  };

  V.raiox = (el, U, ctx) => {
    const R = U.rx || {}, top = (U.res && U.res.top) || [];
    const maxP = Math.max(1, ...(R.pesos || []).map(p => p.all));
    el.innerHTML = `<div class="nv-wrap">
      ${R.veredito ? `<section class="nv-card nv-lead"><h3>Como ela cobra</h3>${R.veredito.map(p => `<p>${p}</p>`).join("")}</section>` : ""}
      ${R.erros ? `<section class="nv-card"><h3>${esc(R.errosTitulo || "Seus erros na prova")}</h3>${R.errosNota ? `<p class="nv-hint">${R.errosNota}</p>` : ""}<div class="nv-tablebox"><table class="nv-table"><thead><tr><th>Questão</th><th>Tipo de erro</th><th>O que era</th></tr></thead><tbody>${R.erros.map(e => `<tr><td><b>${e[0]}</b></td><td>${e[1]}</td><td>${e[2]}</td></tr>`).join("")}</tbody></table></div></section>` : ""}
      ${top.length ? `<section class="nv-card"><h3>O que mais cai</h3><div class="nv-top">${top.map(t => `<button class="nv-toprow" data-pg="${t.p}" data-it="${t.it == null ? "" : t.it}"><span class="n">${t.n}×</span><span class="t">${esc(t.t)}${t.star ? " ★" : ""}<small>${esc(t.pv)}</small></span><span class="p">p.${t.p} →</span></button>`).join("")}</div></section>` : ""}
      ${R.pesos ? `<section class="nv-card"><h3>Peso de cada SP nas provas</h3><div class="nv-pesos">${R.pesos.map(p => `<div class="row"><span>SP${p.sp}</span><i><b style="width:${p.all / maxP * 100}%"></b><em style="width:${p.novo / maxP * 100}%"></em></i><span class="mono">${p.all} · ${p.novo} ${esc(R.pesosNovo || "recentes")}</span></div>`).join("")}</div><p class="nv-hint">${esc(R.pesosHint || "Barra clara: total de questões já cobradas. Barra escura: das provas mais recentes.")}</p></section>` : ""}
      ${R.algoritmo ? `<section class="nv-card"><h3>Raciocínio para escolher o antibiótico</h3><ol class="nv-steps">${R.algoritmo.map(a => `<li><b>${esc(a.t.replace(/^\d+\.\s*/, ""))}</b><p>${a.x}</p></li>`).join("")}</ol></section>` : ""}
      ${R.pares ? `<section class="nv-card"><h3>Mesma frase, uma palavra trocada</h3><div class="nv-tablebox"><table class="nv-table"><thead><tr><th>Tema</th><th>Verdadeira</th><th>Falsa</th></tr></thead><tbody>${R.pares.map(p => `<tr><td>${p.base}</td><td class="okc">${p.v}</td><td class="errc">${p.f}</td></tr>`).join("")}</tbody></table></div></section>` : ""}
      ${R.diverg ? `<section class="nv-card"><h3>Onde as provas se contradizem</h3>${R.diverg.map(d => `<div class="nv-div"><b>${d.onde}</b><p>${d.prob}</p><p class="como">${d.como}</p></div>`).join("")}</section>` : ""}
      ${R.confirmar ? `<section class="nv-card"><h3>Gabaritos a confirmar</h3><ul class="nv-aulas">${R.confirmar.map(c => `<li><b>${esc(c.q)}</b> · ${c.x}</li>`).join("")}</ul></section>` : ""}
      ${R.doses ? `<section class="nv-card"><h3>Doses que ela cobra</h3><div class="nv-tablebox"><table class="nv-table"><thead><tr><th>Fármaco</th><th>Dose</th><th>Fonte</th></tr></thead><tbody>${R.doses.map(d => `<tr><td><b>${d[0]}</b></td><td>${d[1]}</td><td class="g">${d[2]}</td></tr>`).join("")}</tbody></table></div></section>` : ""}
    </div>`;
    bindPg(el, ctx);
  };

  /* ---------- resumo: leitor pdf.js + índice dos grifos ---------- */
  // O índice fica na coluna de abas (#pnSlot) quando ela está à vista.
  // Com a coluna recolhida, no celular ou no modo leitura, ele abre pelo botão "Índice" da pílula.
  const IC = {
    idx: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5.5 4.5h8M5.5 8h8M5.5 11.5h8M2.5 4.5h.01M2.5 8h.01M2.5 11.5h.01"/></svg>',
    prev: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 5 8l5 5"/></svg>',
    next: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3 5 5-5 5"/></svg>',
    down: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10"/></svg>',
    ext: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.5h4v4M13.5 2.5 8 8M12 9.5v4H2.5V4h4"/></svg>',
    full: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6V2.5H6M13.5 6V2.5H10M2.5 10v3.5H6M13.5 10v3.5H10"/></svg>',
    x: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m4 4 8 8M12 4l-8 8"/></svg>'
  };
  const MAXW = 1100;   // "Largura" ajusta à tela, mas sem passar disto (no modo leitura a página ficaria enorme)
  V.resumo = async (el, U, ctx, item) => {
    const base = item.dir || "", pdf = item.pdf || base + "resumo.pdf", lib = item.lib || base;
    const res = (U && U.res) || { idx: [] };
    const thumbs = item.thumbs || (item.dir ? base + "thumbs/p-" : null);
    let toc = item.toc || [];
    const P = prog(ctx.ns + ":leitor");
    const app = document.getElementById("app") || document.body;
    // página → questões da APF que caíram ali
    const apfAt = {};
    if (U && U.apf && item.apfKey) U.apf.forEach(q => (q.link || []).forEach(l => { if (l.t === item.apfKey) (apfAt[l.p] = apfAt[l.p] || []).push(q); }));
    const idxAt = {}; (res.idx || []).forEach(x => (idxAt[x.p] = idxAt[x.p] || []).push(x));
    const temIdx = () => !!((res.idx && res.idx.length) || toc.length);
    let spF = "", side = temIdx() ? "indice" : "paginas";
    el.innerHTML = `<div class="nv-reader"><div class="nv-pdf">
        <div class="nv-pscroll" id="ps"><div class="nv-msg">Carregando o resumo…</div></div>
        <div class="nv-sheet" hidden role="dialog" aria-label="Índice do resumo">
          <div class="nv-sheet-h"><b>${esc(item.label || "Resumo")}</b><button class="nv-sheet-x" data-fechar aria-label="Fechar o índice">${IC.x}</button></div>
        </div>
        <div class="nv-pill" role="toolbar" aria-label="Controles do leitor">
          <button class="pl-idx" data-idx aria-expanded="false" title="Índice">${IC.idx}<span class="pl-t">Índice</span></button><i class="pl-sep pl-idx" aria-hidden="true"></i>
          <button data-nav="-1" aria-label="Página anterior" title="Página anterior (←)">${IC.prev}</button>
          <span class="pl-pg"><input class="pl-in" type="number" min="1" value="1" aria-label="Página"><span class="pl-tot">/ –</span></span>
          <button data-nav="1" aria-label="Próxima página" title="Próxima página (→)">${IC.next}</button>
          <i class="pl-sep pl-zoom" aria-hidden="true"></i>
          <button class="pl-zoom pl-zb" data-z="-1" aria-label="Diminuir" title="Diminuir">−</button><button class="pl-zoom" data-z="0" title="Ajustar à largura">Largura</button><button class="pl-zoom pl-zb" data-z="1" aria-label="Aumentar" title="Aumentar">+</button>
          <i class="pl-sep" aria-hidden="true"></i>
          <a href="${pdf}" download aria-label="Baixar o PDF" title="Baixar o PDF">${IC.down}</a>
          <a class="pl-abrir" href="${pdf}" target="_blank" rel="noopener" aria-label="Abrir o PDF em nova aba" title="Abrir o PDF em nova aba">${IC.ext}</a>
          <button class="pl-ler" data-ler aria-pressed="false" title="Modo leitura">${IC.full}<span class="pl-t">Modo leitura</span></button>
        </div>
      </div></div>`;
    const ps = el.querySelector("#ps"), sheet = el.querySelector(".nv-sheet"), pgin = el.querySelector(".pl-in");
    const idxBtn = el.querySelector("[data-idx]"), lerBtn = el.querySelector("[data-ler]");
    // o índice é um bloco só, que muda de lugar: coluna de abas ou janela da pílula
    const idx = document.createElement("div"); idx.className = "nv-idxbox";
    idx.innerHTML = `<div class="nv-frow nv-sidetabs" role="group" aria-label="Mostrar"></div><div class="nv-idxlist"></div>`;
    const ri = idx.querySelector(".nv-idxlist"), sideTabs = idx.querySelector(".nv-sidetabs");
    const narrow = () => matchMedia("(max-width:760px)").matches;
    function apfBadges(p) { return (apfAt[p] || []).map(q => `<button class="tag hot" data-q="${q.id}" title="Abrir a questão">APF SP${q.sp} Q${q.n}</button>`).join(" "); }

    /* ----- onde o índice fica ----- */
    let naColuna = false;
    function slotOk() {
      const s = document.getElementById("pnSlot"), p = document.getElementById("painel");
      if (!s || !p || p.hidden || app.classList.contains("pn-off") || app.classList.contains("leitura")) return null;
      return getComputedStyle(p).display === "none" ? null : s;
    }
    function place() {
      const s = slotOk();
      if (s) { const novo = s.hidden; if (idx.parentNode !== s) s.replaceChildren(idx); s.hidden = false; sheet.hidden = true; naColuna = true; if (novo) abaAVista(); }
      else { const s2 = document.getElementById("pnSlot"); if (s2 && s2.contains(idx)) { s2.replaceChildren(); s2.hidden = true; } if (idx.parentNode !== sheet) sheet.appendChild(idx); naColuna = false; }
      el.querySelectorAll(".pl-idx").forEach(b => b.hidden = naColuna);
      idxBtn.setAttribute("aria-expanded", String(!sheet.hidden));
      markCur(true);
    }
    // com o índice na coluna, a lista de abas ganha um teto (CSS): a aba aberta precisa continuar à vista
    function abaAVista() {
      const ab = document.querySelector("#painel .pn-abas"); if (!ab) return;
      const sel = ab.querySelector('.pn-item[aria-current="true"]') || ab.querySelector('.pn-aba[aria-selected="true"]'); if (!sel) return;
      const r = sel.getBoundingClientRect(), box = ab.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) ab.scrollTop += (r.top - box.top) - (ab.clientHeight - r.height) / 2;
    }
    function sheetOpen(on) { sheet.hidden = !on; idxBtn.setAttribute("aria-expanded", String(on)); if (on) { if (side === "paginas") drawSide(); markCur(true); } }
    idxBtn.onclick = () => sheetOpen(sheet.hidden);
    el.querySelector("[data-fechar]").onclick = () => sheetOpen(false);

    /* ----- índice e páginas ----- */
    const thumbCache = {};
    let tio = null;
    function observeThumbs() {
      if (tio) tio.disconnect();
      const cs = ri.querySelectorAll("canvas[data-tp]"); if (!cs.length) return;
      tio = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { tio.unobserve(en.target); renderThumb(+en.target.dataset.tp, en.target); } }), { root: ri, rootMargin: "400px 0px" });
      cs.forEach(c => tio.observe(c));
    }
    async function renderThumb(p, c) {
      if (!R.doc) return;
      try {
        if (!thumbCache[p]) {
          const page = await R.doc.getPage(p), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 220 / v1.width });
          const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
          await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
          thumbCache[p] = cv.toDataURL("image/jpeg", .72);
        }
        if (c.isConnected) { const img = new Image(); img.alt = ""; img.src = thumbCache[p]; c.replaceWith(img); }
      } catch (e) {}
    }
    function drawTabs() {
      const opts = (temIdx() ? [["indice", "Índice"]] : []).concat(thumbs || R.doc ? [["paginas", "Páginas"]] : []);
      sideTabs.innerHTML = opts.map(([k, l]) => `<button class="chip sm" data-side="${k}" aria-pressed="${side === k}">${l}</button>`).join("");
      sideTabs.querySelectorAll("[data-side]").forEach(b => b.onclick = () => { side = b.dataset.side; drawSide(); });
    }
    function drawSide() {
      drawTabs();
      if (side === "paginas") {
        const n = R.doc ? R.doc.numPages : 0;
        ri.innerHTML = n ? `<div class="nv-thumbs">${Array.from({ length: n }, (_, i) => i + 1).map(p => `<button class="nv-th ${p === R.cur ? "cur" : ""}" data-p="${p}" aria-label="Página ${p}">${thumbs ? `<img loading="lazy" src="${thumbs}${String(p).padStart(2, "0")}.jpg" alt="">` : thumbCache[p] ? `<img src="${thumbCache[p]}" alt="">` : `<canvas data-tp="${p}" style="aspect-ratio:1/${R.ratio || 1.414}"></canvas>`}<span>p.${p}${idxAt[p] ? ` <b>${idxAt[p].length}</b>` : ""}${apfAt[p] ? ` <b class="apf">APF</b>` : ""}</span></button>`).join("")}</div>` : `<p class="nv-hint">Carregando as páginas…</p>`;
      } else if (res.idx && res.idx.length) {
        const sps = Object.keys(res.sp || {}).filter(k => /^SP/.test(k));
        const list = res.idx.filter(x => !spF || ("SP" + x.sp) === spF);
        ri.innerHTML = `<div class="nv-frow nv-spf" style="margin-bottom:6px"><button class="chip sm" data-s="" aria-pressed="${!spF}">Tudo</button>${sps.map(k => `<button class="chip sm" data-s="${k}" aria-pressed="${spF === k}">${k}</button>`).join("")}</div>` +
          list.map(x => `<button class="nv-ix" data-p="${x.p}" data-ip="${x.p}"><span class="p">p.${x.p}</span><span><b>${esc(x.t)}${x.star ? " ★" : ""}</b><small>${esc(x.lb ? x.lb.join(" · ") : x.pv)}</small>${x.peg ? `<small class="peg">${esc(x.peg)}</small>` : ""}</span></button>`).join("");
      } else {
        ri.innerHTML = toc.map(t => `<div class="nv-ix${t.lvl ? " sub" : ""}" data-ip="${t.p}"><span class="p">p.${t.p}</span><span><button class="link" data-p="${t.p}">${esc(t.t)}</button>${t.d ? `<small>${esc(t.d)}</small>` : ""}${apfBadges(t.p) ? `<small>${apfBadges(t.p)}</small>` : ""}</span></div>`).join("") +
          (Object.keys(apfAt).length ? `<p class="nv-hint" style="margin-top:10px">As etiquetas roxas são as questões da APF T11 que caíram naquela página.</p>` : "");
      }
      ri.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { R.go(+b.dataset.p); if (!naColuna && narrow()) sheetOpen(false); });
      ri.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { spF = b.dataset.s; drawSide(); });
      ri.querySelectorAll("[data-q]").forEach(b => b.onclick = e => { e.stopPropagation(); ctx.openView(item.apfView || "apf", { f: { mode: "estudo", n: 0 }, ids: [b.dataset.q], start: true }); });
      if (side === "paginas") { if (!thumbs) observeThumbs(); const c = ri.querySelector(".nv-th.cur"); if (c) scrollList(c); }
      else markCur(true);
    }
    // rola só a lista do índice (scrollIntoView mexeria também na coluna inteira)
    function scrollList(x) {
      if (!ri.offsetParent) return;
      const t = x.offsetTop, b = t + x.offsetHeight;
      if (t < ri.scrollTop + 8 || b > ri.scrollTop + ri.clientHeight - 8) ri.scrollTop = Math.max(0, t - ri.clientHeight / 3);
    }
    // o item do índice da página em que você está fica marcado
    let curMarked = -1;
    function markCur(force) {
      if (side === "paginas") { ri.querySelectorAll(".nv-th").forEach(t => t.classList.toggle("cur", +t.dataset.p === R.cur)); const c = ri.querySelector(".nv-th.cur"); if (c && force !== false) scrollList(c); return; }
      const xs = [...ri.querySelectorAll("[data-ip]")]; if (!xs.length) return;
      let best = 0; xs.forEach(x => { const p = +x.dataset.ip; if (p <= R.cur && p > best) best = p; });
      if (!best) best = Math.min(...xs.map(x => +x.dataset.ip));
      if (best === curMarked && !force) return;
      curMarked = best;
      xs.forEach(x => x.classList.toggle("cur", +x.dataset.ip === best));
      const first = xs.find(x => +x.dataset.ip === best); if (first) scrollList(first);
    }
    // sem índice próprio: usa os marcadores do PDF, se houver
    async function outlineToc() {
      try {
        const ol = await R.doc.getOutline(); if (!ol || !ol.length) return [];
        const total = (function cnt(a) { return a.reduce((s, x) => s + 1 + cnt(x.items || []), 0); })(ol);
        const maxLvl = total > 60 ? 0 : 1, out = [];
        async function pageOf(dest) {
          if (typeof dest === "string") dest = await R.doc.getDestination(dest);
          if (!Array.isArray(dest) || dest[0] == null) return 0;
          return typeof dest[0] === "number" ? dest[0] + 1 : (await R.doc.getPageIndex(dest[0])) + 1;
        }
        async function walk(a, lvl) { for (const x of a) { let p = 0; try { p = await pageOf(x.dest); } catch (e) {} const t = String(x.title || "").replace(/\s+/g, " ").trim(); if (p && t && !(out.length && out[out.length - 1].t === t && out[out.length - 1].p === p)) out.push({ t, p, lvl }); if (lvl < maxLvl && x.items && x.items.length) await walk(x.items, lvl + 1); } }
        await walk(ol, 0);
        return out;
      } catch (e) { return []; }
    }

    /* ----- páginas do PDF ----- */
    const R = { doc: null, pages: [], cur: 1, z: P.z || 0, pending: ctx.page || P.page || 0,
      width() { return this.z ? this.baseW * this.z : Math.max(200, Math.min(ps.clientWidth - 24, MAXW)); },
      layout() {   // muda o tamanho das páginas sem perder o ponto em que você estava
        const d0 = this.pages[this.cur - 1], top0 = d0 ? d0.offsetTop - ps.offsetTop : 0;
        const frac = d0 && d0.offsetHeight ? Math.max(0, Math.min(1, (ps.scrollTop - top0) / d0.offsetHeight)) : 0;
        const w = this.width();
        this.pages.forEach(d => { d.style.width = w + "px"; d.style.height = (w * this.ratio) + "px"; d.dataset.w = ""; });
        if (d0) ps.scrollTop = d0.offsetTop - ps.offsetTop + frac * d0.offsetHeight;
        this.drawVisible();
      },
      drawVisible() { const a = ps.scrollTop - 800, b = ps.scrollTop + ps.clientHeight + 800; this.pages.forEach((d, i) => { const t = d.offsetTop - ps.offsetTop; if (t + d.offsetHeight > a && t < b) this.draw(i + 1); }); },
      go(p, quiet) { if (!this.doc) { this.pending = p; return; } p = Math.max(1, Math.min(this.doc.numPages, p)); const d = this.pages[p - 1]; ps.scrollTop = d.offsetTop - ps.offsetTop - 8; this.draw(p); },
      async draw(i) { const d = this.pages[i - 1]; if (!d) return; const w = parseFloat(d.style.width) || this.width(); if (d.dataset.w == w) return; d.dataset.w = w;
        const page = await this.doc.getPage(i); const v1 = page.getViewport({ scale: 1 }); const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vp = page.getViewport({ scale: w / v1.width * dpr }); const c = d.querySelector("canvas"); c.width = vp.width; c.height = vp.height; c.style.width = w + "px"; c.style.height = (vp.height / dpr) + "px";
        await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise; }
    };

    /* ----- modo leitura ----- */
    function setLer(on) {
      app.classList.toggle("leitura", on);
      lerBtn.setAttribute("aria-pressed", String(on));
      lerBtn.title = on ? "Sair do modo leitura (Esc)" : "Modo leitura";
      lerBtn.innerHTML = on ? `<span class="pl-t">Sair</span><kbd>esc</kbd>` : `${IC.full}<span class="pl-t">Modo leitura</span>`;
      place();
      if (R.doc) { if (!R.z) R.layout(); else R.drawVisible(); }
    }
    lerBtn.onclick = () => setLer(!app.classList.contains("leitura"));

    /* ----- eventos: só valem enquanto este leitor estiver na tela ----- */
    let io = null;
    const vivo = () => { if (el.isConnected && el.contains(ps)) return true; limpa(); return false; };
    function onResize() { if (!vivo()) return; place(); if (R.doc && !R.z) R.layout(); }
    function onPainel() { if (vivo()) place(); }
    function onKey(e) {
      if (!vivo()) return;
      if (e.key === "Escape") {
        if (!sheet.hidden) { sheetOpen(false); e.preventDefault(); }
        else if (app.classList.contains("leitura")) { setLer(false); e.preventDefault(); }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.target && e.target.closest && e.target.closest("input,textarea,select,[contenteditable]")) return;
      if (e.key === "ArrowRight") { R.go(R.cur + 1); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { R.go(R.cur - 1); e.preventDefault(); }
    }
    function limpa() {
      removeEventListener("resize", onResize); removeEventListener("painel", onPainel); document.removeEventListener("keydown", onKey);
      if (io) io.disconnect(); if (tio) tio.disconnect();
    }
    addEventListener("resize", onResize); addEventListener("painel", onPainel); document.addEventListener("keydown", onKey);

    place();
    drawSide();
    try {
      if (!window.pdfjsLib) await loadScript(lib + "pdf.min.js");
      pdfjsLib.GlobalWorkerOptions.workerSrc = lib + "pdf.worker.min.js";
      R.doc = await pdfjsLib.getDocument(pdf).promise;
    } catch (e) { ps.innerHTML = `<div class="nv-msg">O leitor não carregou aqui. Use o botão de abrir o PDF em nova aba, na barra de baixo.</div>`; return; }
    if (!vivo()) return;
    const p1 = await R.doc.getPage(1), v = p1.getViewport({ scale: 1 }); R.ratio = v.height / v.width; R.baseW = v.width;
    ps.innerHTML = ""; el.querySelector(".pl-tot").textContent = "/ " + R.doc.numPages; pgin.max = R.doc.numPages;
    for (let i = 1; i <= R.doc.numPages; i++) { const d = document.createElement("div"); d.className = "nv-page"; d.dataset.p = i; d.innerHTML = `<canvas></canvas><span>p.${i}</span>`; ps.appendChild(d); R.pages.push(d); }
    R.pages.forEach(d => { const w = R.width(); d.style.width = w + "px"; d.style.height = (w * R.ratio) + "px"; });
    io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) R.draw(+en.target.dataset.p); }), { root: ps, rootMargin: "800px 0px" });
    R.pages.forEach(d => io.observe(d));
    let last = 0;
    ps.addEventListener("scroll", () => {
      const top = ps.scrollTop + ps.clientHeight * .3; let c = 1;
      for (const d of R.pages) if (d.offsetTop - ps.offsetTop <= top) c = +d.dataset.p;
      if (c !== R.cur) { R.cur = c; pgin.value = c; markCur(); }
      if (Date.now() - last > 1500) { last = Date.now(); P.page = c; SAVE(); }
    }, { passive: true });
    pgin.onchange = e => R.go(+e.target.value);
    el.querySelectorAll("[data-nav]").forEach(b => b.onclick = () => R.go(R.cur + +b.dataset.nav));
    el.querySelectorAll("[data-z]").forEach(b => b.onclick = () => { const k = +b.dataset.z; if (!k) R.z = 0; else { const cur = R.z || R.width() / R.baseW; R.z = Math.max(.5, Math.min(3, cur * (k > 0 ? 1.2 : 1 / 1.2))); } P.z = R.z; SAVE(); R.layout(); });
    if (!temIdx()) { const ot = await outlineToc(); if (ot.length && vivo()) { toc = ot; side = "indice"; } }
    drawSide();
    if (R.pending) R.go(R.pending);
  };

  /* ---------- APFs (Tutoria UC15) ---------- */
  function prepApf(q) {
    return {
      id: q.id, sp: q.sp,
      tags: [{ l: "APF SP" + q.sp + " · Q" + q.n }, { l: "T11" }].concat(q.disc ? [{ l: "discursiva" }] : []),
      enun: q.enun, itens: [],
      opts: q.disc ? [] : q.alts.map((h, i) => ({ html: h, ok: i === q.gab, why: "" })),
      gab: q.disc ? `<span class="tag">resposta de uma aluna da T11</span><br>${q.resp}` : "", gabLabel: q.disc ? "" : LET[q.gab],
      com: (q.nota ? q.nota : "") + (q.marcas ? `<span class="tag warn">marcas da tutora</span> ${q.marcas}` : ""),
      pg: [], tabLinks: (q.link || []).map(l => ({ tab: l.t, page: l.p, label: (l.t === "veterana" ? "Resumo da veterana p." : "Resumo SP1 p.") + l.p }))
    };
  }
  V.apf = (el, U, ctx) => {
    const items = U.apf.map(q => Object.assign({}, q, { tus: [], grupo: q.disc ? "Só discursivas" : "Só objetivas" }));
    quiz(el, ctx, { ns: ctx.ns + ":apf", items, grupos: ["Só objetivas", "Só discursivas"], temas: null, prep: prepApf, keepOrder: true });
  };
  V.apfraiox = (el, U, ctx) => {
    const P = prog(ctx.ns + ":apf");
    const bySp = {}; U.apf.forEach(q => (bySp[q.sp] = bySp[q.sp] || []).push(q));
    const first = h => { const t = strip(h).replace(/\s+/g, " "); return t.length > 120 ? t.slice(0, 118) + "…" : t; };
    el.innerHTML = `<div class="nv-wrap wide">
      <section class="nv-card nv-lead"><h3>Como a Ana Elisa cobra na APF</h3>
        <p>As 5 APFs da T11, uma por SP: ${U.apf.filter(q => !q.disc).length} objetivas de 4–5 alternativas e ${U.apf.filter(q => q.disc).length} discursivas de caso clínico. Abaixo, o que caiu em cada uma. Clique numa questão para abri-la, ou faça a APF inteira da SP.</p></section>
      <div class="nv-apfgrid">${Object.keys(bySp).map(sp => { const qs = bySp[sp], m = U.sps[sp] || {}; const done = qs.filter(q => P.r && P.r[q.id]).length;
        return `<section class="nv-card nv-apfsp"><header><span class="tag hot">SP${sp}</span><b>${esc(m.tema || "")}</b><span class="mono">${done}/${qs.length}</span></header>
          <p class="nv-hint">${esc(m.formato || "")}${m.data ? " · " + esc(m.data) : ""}</p>
          <ol class="nv-apfq">${qs.map(q => `<li><span class="mono">Q${q.n}</span><button class="link" data-q="${q.id}">${q.disc ? `<span class="tag">discursiva</span> ` : ""}${esc(first(q.enun))}</button>${P.r && P.r[q.id] ? ` <span class="dot ${P.r[q.id] === "ok" ? "ok" : "err"}"></span>` : ""}</li>`).join("")}</ol>
          <button class="btn-pri" data-sp="${sp}">Fazer a APF da SP${sp}</button></section>`; }).join("")}</div></div>`;
    el.querySelectorAll("[data-q]").forEach(b => b.onclick = () => ctx.openView("apf", { f: { mode: "estudo", n: 0 }, ids: [b.dataset.q], start: true }));
    el.querySelectorAll("[data-sp]").forEach(b => b.onclick = () => ctx.openView("apf", { f: { sp: [b.dataset.sp], mode: "prova", n: 0 }, start: true }));
  };

  /* ---------- resumo denso (HTML) ---------- */
  V.denso = (el, U, ctx, item) => {
    const D = window[item.global || "UC_DENSO"];
    if (!D) { el.innerHTML = `<div class="nv-msg">Resumo denso não encontrado.</div>`; return; }
    el.innerHTML = `<div class="nv-wrap nv-denso">
      <nav class="nv-toc sticky">${D.secoes.map(s => `<a class="chip sm" href="#" data-s="${s.id}">${esc(s.t)}</a>`).join("")}</nav>
      ${D.apf ? `<section class="nv-card nv-hero"><h3>${esc(D.titulo)}</h3><p>${esc(D.apf)}</p>
        <div class="legend"><span class="lg apf">caiu na APF</span><span class="lg pega">pegadinha</span><span class="lg fix">erro da veterana</span></div></section>` : ""}
      ${D.secoes.map(s => `<section class="nv-card" id="dn-${s.id}"><div class="nv-dh"><h3>${esc(s.t)}</h3>${s.p ? `<button class="link" data-p="${s.p}">resumo completo p.${s.p} →</button>` : ""}</div>${s.html}</section>`).join("")}
    </div>`;
    el.querySelectorAll("[data-s]").forEach(a => a.onclick = e => { e.preventDefault(); const t = el.querySelector("#dn-" + a.dataset.s); const sc = el.closest(".viewer") || el; sc.scrollTo({ top: t.offsetTop - 60, behavior: "smooth" }); });
    el.querySelectorAll("[data-p]").forEach(b => b.onclick = () => ctx.openTab(item.fullTab || "resumo", { page: +b.dataset.p }));
  };

  /* ---------- Lab UC15 (dados extraídos do Lab_UC15.html) ---------- */
  /* src: "T9" | "T10" | "T11" (provas reais) ou "nova" (treino). Discursivas (U.qdisc) entram como resposta escrita + autocorreção. */
  const labTab = (head, rows) => `<div class="lt-wrap"><table class="lt">${head ? `<thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead>` : ""}<tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  function prepLab(q) {
    const prova = q.src !== "nova";
    const tags = [{ l: "SP" + q.sp }, prova ? { l: "caiu na " + q.src + (q.n ? " · Q" + q.n : q.titulo ? " · " + q.titulo.split("—")[0].trim() : ""), c: "hot" } : { l: "treino" }];
    if (q.k === "d") {
      const why = i => q.why && q.why[i] ? ` — ${q.why[i]}` : "";
      const gab = q.curta ? q.resp
        : q.gaso ? `<ol>${q.resp.map((r, i) => `<li><b>${r}</b>${why(i)}</li>`).join("")}</ol>`
        : `<ol>${q.rows.map((r, i) => `<li>${r.slice(1).join(" · ")}: <b>${q.opts[q.resp[i]]}</b>${why(i)}</li>`).join("")}</ol>`;
      return { id: q.id, sp: q.sp, tags: tags.concat({ l: "discursiva" }), enun: q.enun + (q.head ? labTab(q.head, q.rows) : ""), itens: [], opts: [], gab, com: q.com ? `<span class="tag warn">na prova</span> ${q.com}` : "", pg: [] };
    }
    return {
      id: q.id, sp: q.sp, tags,
      enun: q.enun, itens: [],
      opts: q.alts.map((h, i) => ({ html: h, ok: i === q.gab, why: "" })),
      gabLabel: LET[q.gab], com: (q.com || "") + (q.pega ? `<p><span class="tag warn">pegadinha</span> ${q.pega}</p>` : ""), pg: []
    };
  }
  V.labq = (el, U, ctx) => {
    const tu = q => q.src === "nova" ? "treino" : q.src;
    const items = U.qobj.map(q => Object.assign({}, q, { k: "o", tus: [tu(q)] }))
      .concat((U.qdisc || []).map(q => Object.assign({}, q, { k: "d", tus: [tu(q)] })));
    quiz(el, ctx, { ns: ctx.ns + ":labq", items, turmas: ["T11", "T10", "T9", "treino"], tuLabel: "Origem", noRep: true, prep: prepLab });
  };

  /* ---------- Pato UC15 (dados extraídos do Pato_UC15_Questoes.html) ---------- */
  const AULA = a => a ? "Aula " + a : "Fisio T11";
  function prepPato(q) {
    return {
      id: q.id, sp: q.sp,
      tags: [{ l: AULA(q.a) }].concat(q.r ? [{ l: q.r }] : []).concat(q.p ? [{ l: "caiu em prova", c: "hot" }] : []).concat(q.d ? [{ l: "discursiva" }] : []),
      enun: esc(q.e).replace(/\n/g, "<br>"), itens: (q.it || []).map((x, i) => ["I", "II", "III", "IV", "V", "VI"][i] + ". " + x),
      opts: q.d ? [] : (q.o || []).map((h, i) => ({ html: h, ok: i === q.c, why: "" })),
      gab: esc(q.ans || "").replace(/\n/g, "<br>"), gabLabel: LET[q.c], com: q.d ? "" : (q.x || ""), pg: []
    };
  }
  V.patoq = (el, U, ctx) => {
    const items = U.q.map((q, i) => Object.assign({}, q, { id: "p" + i, sp: AULA(q.a), tus: q.p ? ["caiu em prova"] : [], grupo: q.d ? "Só discursivas" : "Só objetivas" }));
    quiz(el, ctx, { ns: ctx.ns + ":patoq", items, spLabel: "Aula", turmas: ["caiu em prova"], tuLabel: "Origem", noRep: true, temas: null, prep: prepPato });
  };

  /* ---------- vídeos (com capítulos quando existem) ---------- */
  V.videos = (el, U, ctx, item) => {
    const P = prog(ctx.ns + ":videos");
    P.pos = P.pos || {};
    let cur = Math.min(P.cur || 0, item.videos.length - 1);
    function fmt(t) { t = Math.floor(t); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); }
    function draw() {
      const v = item.videos[cur];
      const chap = v.chapters || (v.chap && U && U.chap ? U.chap[v.chap] || [] : []);
      el.innerHTML = `<div class="nv-wrap wide"><div class="nv-vid">
        <div class="nv-player"><video id="vv" controls preload="metadata" playsinline src="${v.src}"></video>
          <div class="nv-vtitle"><b>${esc(v.t)}</b>${v.d ? `<span class="mono">${esc(v.d)}</span>` : ""}</div></div>
        <aside class="nv-vlist">
          ${item.videos.length > 1 ? `<div class="nv-vtabs">${item.videos.map((x, i) => `<button class="chip sm" data-v="${i}" aria-pressed="${i === cur}">${esc(x.short || x.t)}</button>`).join("")}</div>` : ""}
          ${chap.length ? `<h4>Capítulos</h4>${chap.map((c, i) => `${c.k && (!i || chap[i - 1].k !== c.k) ? `<div class="nv-chapk">${esc(c.k)}</div>` : ""}<button class="nv-chap" data-t="${c.t}"><span class="mono">${fmt(c.t)}</span><span>${esc(c.title)}</span>${c.t11 ? `<span class="tag hot">caiu</span>` : ""}${c.star ? `<span class="tag hot">★ APF</span>` : ""}${c.pega ? `<span class="tag warn">pegadinha</span>` : ""}</button>`).join("")}` : `<p class="nv-hint">Continua de onde você parou, neste navegador.</p>`}
        </aside></div></div>`;
      const vv = el.querySelector("#vv");
      const key = v.src;
      vv.addEventListener("loadedmetadata", () => { if (P.pos[key] && P.pos[key] < vv.duration - 5) vv.currentTime = P.pos[key]; }, { once: true });
      let last = 0;
      vv.addEventListener("timeupdate", () => { if (Math.abs(vv.currentTime - last) > 5) { last = vv.currentTime; P.pos[key] = Math.floor(vv.currentTime); SAVE(); } });
      el.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { cur = +b.dataset.v; P.cur = cur; SAVE(); draw(); });
      el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { vv.currentTime = +b.dataset.t; vv.play().catch(() => {}); });
    }
    draw();
  };

  /* =====================================================================
     FLASHCARDS (28/11) — layout da 1ª versão (filtros compactos em cima, carta direto),
     com os componentes do site. Again / Hard / Good / Easy como no Anki:
     Again volta 3 cartas depois; Hard volta no fim. U.cards = [{id, r, q, a, d?, img?}]
     ===================================================================== */
  let fcKeys = null;
  const RATE = [["again", "Again", "err", "volta em 3"], ["hard", "Hard", "", "volta no fim"], ["good", "Good", "ok", ""], ["easy", "Easy", "acc", ""]];
  V.flashcards = (el, U, ctx) => {
    const P = prog(ctx.ns + ":fc");
    const F = P.f = Object.assign({ reg: "", only: "all" }, P.f);
    const cards = U.cards || [];
    const regs = [...new Set(cards.map(c => c.r))];
    const bad = id => P.r[id] === "again" || P.r[id] === "hard";
    let order = [], i = 0, flip = false, open = false, shuf = false;

    function build(sh) {
      if (sh != null) shuf = sh;
      let l = cards.filter(c => (!F.reg || c.r === F.reg) && (F.only !== "bad" || bad(c.id)));
      order = shuf ? shuffle(l) : l; i = 0; flip = false; draw();
    }
    function draw() {
      const ids = [...new Set(order.map(c => c.id))], n = v => ids.filter(x => P.r[x] === v).length;
      const nb = cards.filter(c => bad(c.id)).length;
      const c = order[i];
      let body;
      if (!order.length) body = `<section class="nv-card nv-msg">Nenhuma carta com esse filtro.</section>`;
      else if (i >= order.length) {
        const ruim = ids.filter(bad).length;
        body = `<section class="nv-card nv-end"><div class="nv-big">${ids.length - ruim}<small>/${ids.length}</small></div><p>Fim da rodada · Good ou Easy no último toque.</p>
          <div class="nv-frow">${ruim ? `<button class="btn-pri" id="fcBad">Rever as ${ruim} em Again ou Hard</button>` : ""}<button class="btn" id="fcRe">Recomeçar</button></div></section>`;
      } else {
        const img = c.img ? `<img class="nv-fc-img" src="${esc(c.img)}" alt="">` : "";
        body = `<article class="nv-card nv-fc${flip ? " back" : ""}" id="fcCard">
            <div class="nv-tags"><span class="tag">${esc(c.r)}</span></div>
            <div class="nv-fc-q">${c.q}</div>${img}
            ${flip ? `<div class="nv-expl nv-fc-a">${c.a}${c.d ? `<p>${c.d}</p>` : ""}</div>` : `<div class="nv-fc-hint">toque para virar</div>`}
          </article>
          <div class="nv-fc-rate">${RATE.map(([v, l, k, h]) => `<button class="btn ${k}" data-r="${v}" ${flip ? "" : "disabled"}><span>${l}</span><small>${h || "&nbsp;"}</small></button>`).join("")}</div>
          <div class="nv-fc-nav"><button class="btn" id="fcPrev" ${i ? "" : "disabled"}>← Anterior</button><button class="btn" id="fcNext">Próxima →</button></div>`;
      }
      el.innerHTML = `<div class="nv-wrap">
        <section class="nv-card nv-fc-filt">
          <button class="nv-fc-ftog" id="fcTog" aria-expanded="${open}"><span class="nv-flabel">Filtros</span>
            <span class="nv-fc-fsum">${esc(F.reg || U.todas || "Todas as regiões")} · ${F.only === "bad" ? "só Again + Hard" : "todas as cartas"} · ${shuf ? "embaralhadas" : (U.ordem || "na ordem das aulas")}</span><span class="nv-fc-chev" aria-hidden="true">▾</span></button>
          ${open ? `<div class="nv-filters nv-fc-fbody">
            ${chipRow(U.rotulo || "Região", [{ v: "", l: "Todas", n: cards.length }].concat(regs.map(r => ({ v: r, l: r, n: cards.filter(x => x.r === r).length }))), F.reg, "reg", false)}
            <div class="nv-frow"><span class="nv-flabel">Cartas</span>
              <button class="chip sm" data-f="only" data-v="all" aria-pressed="${F.only !== "bad"}">Todas</button>
              <button class="chip sm" data-f="only" data-v="bad" aria-pressed="${F.only === "bad"}">Só Again + Hard<span class="kind">${nb}</span></button></div>
            <div class="nv-frow"><span class="nv-flabel">Ordem</span>
              <button class="chip sm" data-s="0" aria-pressed="${!shuf}">${U.ordem ? U.ordem.charAt(0).toUpperCase() + U.ordem.slice(1) : "Na ordem das aulas"}</button>
              <button class="chip sm" data-s="1" aria-pressed="${shuf}">Embaralhar</button></div>
            <div class="nv-frow"><span class="nv-flabel">Progresso</span><button class="btn nv-fc-zero" id="fcZero">Zerar Again, Hard, Good e Easy</button></div>
          </div>` : ""}
        </section>
        <div class="nv-qtop"><span><b>${order.length ? Math.min(i + 1, order.length) : 0}</b> de <b>${order.length}</b></span>
          <span class="nv-fc-cnt"><span class="err">Again <b>${n("again")}</b></span> · <span>Hard <b>${n("hard")}</b></span> · <span class="ok">Good <b>${n("good")}</b></span> · <span class="acc">Easy <b>${n("easy")}</b></span></span></div>
        <div class="nv-fc-bar"><i style="width:${order.length ? Math.min(i, order.length) / order.length * 100 : 0}%"></i></div>
        ${body}
        <p class="nv-hint nv-fc-keys"><kbd>espaço</kbd> vira · <kbd>1</kbd> Again · <kbd>2</kbd> Hard · <kbd>3</kbd> Good · <kbd>4</kbd> Easy · <kbd>←</kbd> <kbd>→</kbd> anterior/próxima</p>
      </div>`;
      el.querySelector("#fcTog").onclick = () => { open = !open; draw(); };
      el.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { F[b.dataset.f] = b.dataset.v; SAVE(); build(); });
      el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => build(b.dataset.s === "1"));
      const z = el.querySelector("#fcZero"); if (z) z.onclick = () => { P.r = {}; F.only = "all"; SAVE(); build(); };
      const card = el.querySelector("#fcCard"); if (card) card.onclick = toggle;
      el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => rate(b.dataset.r));
      const pv = el.querySelector("#fcPrev"); if (pv) pv.onclick = () => go(-1);
      const nx = el.querySelector("#fcNext"); if (nx) nx.onclick = () => go(1);
      const bd = el.querySelector("#fcBad"); if (bd) bd.onclick = () => { F.only = "bad"; SAVE(); build(); };
      const re = el.querySelector("#fcRe"); if (re) re.onclick = () => build();
    }
    function toggle() { if (i < order.length) { flip = !flip; draw(); } }
    function go(d) { const j = Math.max(0, Math.min(order.length, i + d)); if (j !== i) { i = j; flip = false; draw(); } }
    function rate(v) {
      if (!flip || i >= order.length) return;
      const c = order[i]; P.r[c.id] = v; SAVE();
      if (v === "again") order.splice(Math.min(i + 4, order.length), 0, c);
      else if (v === "hard") order.push(c);
      i++; flip = false; draw();
    }
    if (fcKeys) document.removeEventListener("keydown", fcKeys);
    fcKeys = e => {
      if (!el.isConnected) { document.removeEventListener("keydown", fcKeys); fcKeys = null; return; }
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " ") { e.preventDefault(); toggle(); }
      else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); rate(RATE[+e.key - 1][0]); }
      else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", fcKeys);
    build();
  };

  /* =====================================================================
     FLUXOGRAMAS (28/11) — U.fluxos = [{t, html}] com caixas .fx-n (start/q/alert/ok/info),
     setas .fx-ar, ramos .fx-br/.fx-col/.fx-lbl e grade .fx-grid. "caiu" = .tag.hot
     ===================================================================== */
  V.fluxo = (el, U) => {
    const fx = U.fluxos || [];
    el.innerHTML = `<div class="nv-wrap wide nv-flux">
      <section class="nv-card nv-filters">
        <div class="nv-frow"><span class="nv-flabel">Ir para</span>${fx.map((f, i) => `<button class="chip sm" data-go="${i}">${esc(f.t)}</button>`).join("")}</div>
        <div class="nv-frow fx-key"><span class="nv-flabel">Legenda</span>
          <span><i class="fx-n start"></i>início</span><span><i class="fx-n q"></i>pergunta ou decisão</span><span><i class="fx-n alert"></i>urgência ou alerta</span><span><i class="fx-n ok"></i>conduta</span><span><span class="tag hot">caiu</span> já caiu em prova</span></div>
        ${U.sub ? `<p class="nv-hint">${esc(U.sub)}</p>` : ""}
      </section>
      ${fx.map((f, i) => `<section class="nv-card" id="fx${i}"><h3>${esc(f.t)}</h3>${f.html}</section>`).join("")}
    </div>`;
    el.querySelectorAll("[data-go]").forEach(b => b.onclick = () => el.querySelector("#fx" + b.dataset.go).scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  /* =====================================================================
     AULA EM TELAS (28/11; por SP e ligada às questões em 03/12) — uma tela por tema:
     tópicos + figura/vídeo do YouTube.
     U.telas = [{t, sl?, tags:[{l,c}], html, img?, cap?, figs?:[{src,cap}], wide?, yt?:{id, start?, titulo, canal}, qs?:[ids]}]
     U.sp, U.titulo, U.qtab (aba das questões), U.nsp (questões da SP no banco), U.ref = {id da questão: [telas]}
     wide = figura embaixo do texto, na largura toda (esquemas com muito texto).
     ===================================================================== */
  function auMedia(t) {
    const figs = (t.figs || []).concat(t.img ? [{ src: t.img, cap: t.cap }] : []);
    const fig = figs.map(f => `<figure class="au-fig"><a href="${esc(f.src)}" target="_blank" rel="noopener" title="Abrir a imagem inteira"><img src="${esc(f.src)}" alt="" loading="lazy"></a>${f.cap ? `<figcaption class="au-cap">${f.cap}</figcaption>` : ""}</figure>`).join("");
    if (t.yt) {
      const y = t.yt, src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(y.id)}?rel=0${y.start ? "&start=" + y.start : ""}`;
      const href = `https://www.youtube.com/watch?v=${encodeURIComponent(y.id)}${y.start ? "&t=" + y.start + "s" : ""}`;
      return `<div class="au-yt"><iframe src="${src}" title="${esc(y.titulo)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
        <p class="au-cap">▶ ${esc(y.titulo)} · <span>${esc(y.canal)}</span> · <a href="${href}" target="_blank" rel="noopener">abrir no YouTube</a></p>${fig}`;
    }
    return fig;
  }
  function auBody(t) {
    const m = t.yt || t.img || (t.figs && t.figs.length);
    if (m && t.wide) return `<div class="au-body solo"><div class="au-txt">${t.html}</div></div><div class="au-media wide">${auMedia(t)}</div>`;
    return `<div class="au-body${m ? "" : " solo"}"><div class="au-txt">${t.html}</div>${m ? `<div class="au-media">${auMedia(t)}</div>` : ""}</div>`;
  }
  const auHead = t => `<div class="au-head"><h3>${esc(t.t)}${t.sl ? ` <small class="au-sl">${esc(t.sl)}</small>` : ""}</h3><div class="nv-tags">${(t.tags || []).map(g => `<span class="tag ${g.c || ""}">${esc(g.l)}</span>`).join("")}</div></div>`;

  /* a tela da aula por cima da questão, sem perder a rodada */
  function aulaPop(ref, ctx) {
    const t = ref.D.telas[ref.k], qtd = ref.D.telas.length;
    const ov = document.createElement("div");
    ov.className = "au-pop"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = `<div class="au-pop-in nv-card au-tela">
        <div class="au-pop-bar"><span class="nv-hint">Aula ${esc(ref.D.titulo || "")} · tela ${ref.k + 1} de ${qtd}</span>
          <span><button class="btn" id="auPopAba">Abrir na aba Aula →</button> <button class="btn-pri" id="auPopX">Voltar à questão</button></span></div>
        ${auHead(t)}${auBody(t)}</div>`;
    const fecha = () => { ov.remove(); document.removeEventListener("keydown", esc_); };
    const esc_ = e => { if (e.key === "Escape") fecha(); };
    ov.addEventListener("click", e => { if (e.target === ov) fecha(); });
    document.body.appendChild(ov);
    ov.querySelector("#auPopX").onclick = fecha;
    ov.querySelector("#auPopAba").onclick = () => { fecha(); ctx.openTab(ref.a.tab || "aula", { item: ref.a.item || 0, page: ref.k + 1 }); };
    document.addEventListener("keydown", esc_);
    ov.querySelector("#auPopX").focus();
  }

  let aulaKeys = null;
  V.aula = (el, U, ctx, item) => {
    const T = U.telas || [], P = prog(ctx.ns + ":aula");
    /* questões da tela embaixo do conteúdo (item.questoes = {data, ns} = o banco da aba de questões) */
    const QB = item && item.questoes ? item.questoes : null;
    let QU = null;
    if (QB) loadData(QB.data).then(D => { QU = D; if (el.isConnected) inlineQs(); }).catch(() => {});
    function inlineQs() {
      const box = el.querySelector("#auIQ"), t = T[i];
      if (!box || !QU || !(t.qs || []).length) return;
      const byId = Object.fromEntries(QU.banco.map(q => [q.id, q]));
      const items = t.qs.map(id => byId[id]).filter(Boolean);
      quiz(box, ctx, { ns: QB.ns + ":provas", items, ids: items.map(q => q.id), inline: true, keepOrder: true,
        prep: q => prepBanco(q, QU.selos), next: i < T.length - 1 ? () => { go(1); } : null });
    }
    let i = ctx.page ? Math.min(ctx.page - 1, T.length - 1) : Math.min(P.i || 0, Math.max(0, T.length - 1));
    const qtab = U.qtab || null;
    function draw() {
      const t = T[i]; P.i = i; SAVE();
      const nq = (t.qs || []).length;
      el.innerHTML = `<div class="nv-wrap wide nv-aula">
        <div class="nv-qtop"><button class="btn" id="auPrev" ${i ? "" : "disabled"}>← Anterior</button><span><b>${i + 1}</b> de <b>${T.length}</b>${U.titulo ? ` · ${esc(U.titulo)}` : ""}</span>
          <span>${qtab && U.sp ? `<button class="btn" id="auQsp" title="Abre a aba de questões filtrada pela SP">Questões da SP${U.sp}${U.nsp ? ` (${U.nsp})` : ""}</button> ` : ""}<button class="btn" id="auNext" ${i < T.length - 1 ? "" : "disabled"}>Próxima →</button></span></div>
        <div class="nv-fc-bar"><i style="width:${(i + 1) / T.length * 100}%"></i></div>
        <div class="au-toc">${T.map((x, k) => `<button class="chip sm" data-k="${k}" aria-pressed="${k === i}">${k + 1}. ${esc(x.t)}</button>`).join("")}</div>
        <article class="nv-card au-tela">
          ${auHead(t)}${auBody(t)}
          ${qtab && nq && !QB ? `<div class="au-qs"><button class="btn-pri" id="auQ">${nq === 1 ? "Fazer a questão" : `Fazer as ${nq} questões`} desta tela →</button><span class="nv-hint">Na dúvida, cada questão traz o link de volta para esta tela.</span></div>` : ""}
        </article>
        ${QB && nq ? `<section class="au-iq" id="auIQ"><div class="nv-msg">Carregando as questões…</div></section>` : ""}
        <p class="nv-hint" style="text-align:center"><kbd>←</kbd> <kbd>→</kbd> trocam de tela</p>
      </div>`;
      el.querySelector("#auPrev").onclick = () => go(-1);
      el.querySelector("#auNext").onclick = () => go(1);
      el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { i = +b.dataset.k; draw(); });
      const q = el.querySelector("#auQ");
      if (q) q.onclick = () => ctx.openTab(qtab, { item: U.qitem || 0, preset: { ids: t.qs, label: `${U.titulo ? U.titulo + " · " : ""}tela ${i + 1}: ${t.t}`, start: true } });
      const qs = el.querySelector("#auQsp");
      if (qs) qs.onclick = () => ctx.openTab(qtab, { item: U.qitem || 0, preset: { f: { sp: [String(U.sp)] } } });
      const toc = el.querySelector(".au-toc"), cur = toc && toc.querySelector("[aria-pressed=true]");
      if (cur) toc.scrollLeft = cur.offsetLeft - (toc.clientWidth - cur.offsetWidth) / 2;
      inlineQs();
    }
    function go(d) { const j = Math.max(0, Math.min(T.length - 1, i + d)); if (j !== i) { i = j; draw(); el.scrollTop = 0; el.closest(".viewer")?.scrollTo?.(0, 0); } }
    if (aulaKeys) document.removeEventListener("keydown", aulaKeys);
    aulaKeys = e => {
      if (!el.isConnected) { document.removeEventListener("keydown", aulaKeys); aulaKeys = null; return; }
      if (document.querySelector(".au-pop")) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", aulaKeys);
    draw();
  };

  /* ---------- API para o shell ---------- */
  window.NATIVO = {
    render(el, item, ctx) {
      ST = ctx.store; SAVE = ctx.save;
      el.innerHTML = `<div class="nv-msg">Carregando…</div>`;
      const dataSrc = item.data || (item.dir ? item.dir + "data.js" : null);
      (dataSrc ? loadData(dataSrc) : Promise.resolve(null)).then(U => item.extra ? (loading[item.extra] = loading[item.extra] || loadScript(item.extra)).then(() => U) : U).then(U => {
        const fn = V[item.view];
        if (!fn) { el.innerHTML = `<div class="nv-msg">Vista "${esc(item.view)}" não existe.</div>`; return; }
        fn(el, U, Object.assign({ ns: item.ns || item.dir || item.data || item.pdf || "x" }, ctx), item);
      }).catch(e => { el.innerHTML = `<div class="nv-msg">Não consegui carregar os dados (${esc(e.message)}).</div>`; });
    }
  };
})();
