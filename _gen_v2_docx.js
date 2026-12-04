/* 预算填报V2模块需求文档：HTML → DOCX 转换生成器（与 gen-query-docx.js 同思路）
   以 预算填报V2模块-需求文档.html 为唯一内容源，解析封面与 article 正文生成同名 docx。
   运行：node _gen_v2_docx.js  */
const fs = require('fs');
const path = require('path');
(async()=>{const DOCX = await import('file:///C:/Users/lwqfo/AppData/Local/Temp/docxgen2/node_modules/docx/build/index.mjs');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, HeadingLevel, AlignmentType, ShadingType, ExternalHyperlink, VerticalAlign } = DOCX;

const ROOT = 'D:/LIAOXIA/work-2026/AI-test/huarun-data-application-legder';
const html = fs.readFileSync(path.join(ROOT, '预算填报V2模块-需求文档.html'), 'utf8');

/* ---------- 极小 HTML 解析（本文档结构已知且规整） ---------- */
function unesc(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');
}
/* 行内片段 → frag[]：{text,bold,gray,link}（支持 <b> <a> <span style="color:#6b7280">案例灰字；<br> 转换行） */
function inlines(text) {
  const out = [];
  const re = /<b>([\s\S]*?)<\/b>|<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>|<span[^>]*style="color:#6b7280"[^>]*>([\s\S]*?)<\/span>/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: unesc(text.slice(last, m.index).replace(/<br\s*\/?>/g, '\n')) });
    if (m[1] != null) out.push({ text: unesc(m[1]), bold: true });
    else if (m[2] != null) out.push({ text: unesc(m[3]), link: m[2] });
    else out.push({ text: unesc(m[4].replace(/<br\s*\/?>/g, '\n')), gray: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: unesc(text.replace(/<br\s*\/?>/g, '\n')) });
  if (!out.length) out.push({ text: '' });
  return out;
}
function stripTags(s){ return String(s).replace(/<[^>]+>/g, ''); }

/* ---------- 封面元信息 ---------- */
const title = unesc((html.match(/<div class="cover">\s*<h1>([^<]+)<\/h1>/) || [])[1] || '预算填报V2模块 · 需求文档');
const sub = unesc((html.match(/class="sub">([^<]+)</) || [])[1] || '');
const metas = [];
const coverBlock = (html.match(/<div class="meta">([\s\S]*?)<\/div>/) || [])[1] || '';
{
  const re = /<b>([^<]+)<\/b>([^<]*?)(?=<\/span>)/g;
  let m2;
  while ((m2 = re.exec(coverBlock))) metas.push([unesc(m2[1].trim()), unesc(m2[2].trim())]);
}
const docVersion = (metas.find(x => x[0] === '文档版本') || [])[1] || '';

/* ---------- article 正文按出现顺序切块：h1|h2|h3|p|table|ul ---------- */
const article = (html.match(/<article>([\s\S]*?)<\/article>/) || [])[1] || '';
const ordered = [];
const tre = /<(h1|h2|h3|p|ul|table)\b[^>]*>([\s\S]*?)<\/\1>/g;
let m;
while ((m = tre.exec(article))) {
  const tag = m[1], inner = m[2];
  if (tag === 'table') {
    let cols = [];
    const thead = inner.match(/<thead>[\s\S]*?<\/thead>/);
    if (thead) cols = [...thead[0].matchAll(/<th>([\s\S]*?)<\/th>/g)].map(x => unesc(stripTags(x[1])));
    const tbody = inner.match(/<tbody>([\s\S]*?)<\/tbody>/) || [, inner.replace(/<thead>[\s\S]*?<\/thead>/, '')];
    const rows = [];
    const trre = /<tr>([\s\S]*?)<\/tr>/g;
    let trm;
    while ((trm = trre.exec(tbody[1]))) {
      rows.push([...trm[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1]));
    }
    const widths = [...inner.matchAll(/<col style="width:(\d+)%">/g)].map(x => +x[1]);
    ordered.push({ t: 'table', cols, rows, widths });
  } else if (tag === 'ul') {
    const items = [];
    const lire = /<li>([\s\S]*?)<\/li>/g;
    let lm;
    while ((lm = lire.exec(inner))) items.push(lm[1]);
    ordered.push({ t: 'ul', items });
  } else {
    ordered.push({ t: tag, html: inner });
  }
}

/* ---------- DOCX 渲染（样式与 指标查询模块-需求文档.docx 一致） ---------- */
const FONT = { ascii: 'Microsoft YaHei', hAnsi: 'Microsoft YaHei', eastAsia: 'Microsoft YaHei' };
const SZ = { h1: 30, h2: 24, h3: 22, body: 21, cell: 18 };
function runs(frag, o = {}) {
  const size = o.size || SZ.body;
  const arr = [];
  frag.forEach(f => {
    const parts = f.text.split('\n');
    parts.forEach((p, i) => {
      const base = { text: p, font: FONT, size, color: f.gray ? '6B7280' : '000000', bold: !!f.bold };
      if (i) base.break = 1;
      if (f.link && !i) {
        arr.push(new ExternalHyperlink({ link: f.link, children: [new TextRun(Object.assign({}, base, { style: 'Hyperlink', color: '0563C1', underline: {} }))] }));
      } else {
        arr.push(new TextRun(base));
      }
    });
  });
  return arr;
}
function para(htmlStr, o = {}) {
  return new Paragraph({ children: runs(inlines(htmlStr), o), spacing: { before: o.before != null ? o.before : 60, after: o.after != null ? o.after : 60, line: 300 } });
}
function headCell(text) {
  return new TableCell({
    shading: { type: ShadingType.CLEAR, fill: 'FAF1DE' },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({ children: [new TextRun({ text, font: FONT, size: SZ.cell, bold: true, color: '7A5207' })], spacing: { line: 260, before: 0, after: 0 } })],
  });
}
function bodyCell(htmlStr, fill) {
  return new TableCell({
    shading: { type: ShadingType.CLEAR, fill },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({ children: runs(inlines(htmlStr), { size: SZ.cell }), spacing: { line: 260, before: 0, after: 0 } })],
  });
}
function tbl(block) {
  const nCols = Math.max(block.cols.length, 1);
  const rows = [new TableRow({ tableHeader: true, children: block.cols.map(headCell) })]
    .concat(block.rows.map((r, i) => new TableRow({ children: r.map(c => bodyCell(c, i % 2 ? 'FDFCF8' : 'FFFFFF')) })));
  const widths = (block.widths && block.widths.length === nCols) ? block.widths : new Array(nCols).fill(Math.round(100 / nCols));
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows, columnWidths: widths.map(w => Math.round(w * 100)) });
}
const children = [];
/* 封面 */
children.push(new Paragraph({ children: [new TextRun({ text: title, font: FONT, size: 44, bold: true, color: '000000' })], alignment: AlignmentType.CENTER, spacing: { before: 2400, after: 200 } }));
children.push(new Paragraph({ children: [new TextRun({ text: sub, font: FONT, size: 22, color: '000000' })], alignment: AlignmentType.CENTER, spacing: { after: 700 } }));
metas.forEach(([k, v]) =>
  children.push(new Paragraph({ children: [new TextRun({ text: k + '：', font: FONT, size: 21, bold: true, color: '000000' }), new TextRun({ text: v, font: FONT, size: 21, color: '000000' })], alignment: AlignmentType.CENTER, spacing: { before: 50, after: 50 } })));
children.push(new Paragraph({ text: '', pageBreakBefore: true }));
/* 正文（按出现顺序） */
ordered.forEach(b => {
  if (b.t === 'h1') children.push(new Paragraph({ children: [new TextRun({ text: unesc(stripTags(b.html)), font: FONT, size: SZ.h1, bold: true, color: '000000' })], heading: HeadingLevel.HEADING_1, spacing: { before: 340, after: 140 } }));
  else if (b.t === 'h2') children.push(new Paragraph({ children: [new TextRun({ text: unesc(stripTags(b.html)), font: FONT, size: SZ.h2, bold: true, color: '7A5207' })], heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 100 } }));
  else if (b.t === 'h3') children.push(new Paragraph({ children: [new TextRun({ text: unesc(stripTags(b.html)), font: FONT, size: SZ.h3, bold: true, color: '8A5A00' })], heading: HeadingLevel.HEADING_3, spacing: { before: 200, after: 80 } }));
  else if (b.t === 'p') children.push(para(b.html, { after: 100 }));
  else if (b.t === 'ul') b.items.forEach(x => children.push(new Paragraph({ children: [new TextRun({ text: '•　', font: FONT, size: SZ.body, color: '000000' })].concat(runs(inlines(x))), indent: { left: 360 }, spacing: { before: 30, after: 30, line: 300 } })));
  else if (b.t === 'table') { children.push(tbl(b)); children.push(new Paragraph({ children: [new TextRun({ text: '', font: FONT })], spacing: { before: 0, after: 60 } })); }
});

const document = new Document({
  creator: '华润金控数据应用组',
  title: '预算填报V2模块需求文档 ' + (docVersion.split('（')[0] || 'V2.0'),
  styles: { default: { document: { run: { font: FONT, size: SZ.body }, paragraph: { spacing: { line: 300 } } } } },
  sections: [{
    properties: { page: { margin: { top: 1100, bottom: 1100, left: 1150, right: 1150 } } },
    children,
  }],
});
Packer.toBuffer(document).then(buf => {
  const out = path.join(ROOT, '预算填报V2模块-需求文档.docx');
  fs.writeFileSync(out, buf);
  console.log('DOCX written:', out, buf.length, 'bytes; blocks:', ordered.length, '; tables:', ordered.filter(b=>b.t==='table').length);
}).catch(e => { console.error('FAIL', e); process.exit(1); });
})();
