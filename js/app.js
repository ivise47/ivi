import { all, put, remove, get, exportAll, importAll } from "./core/db.js";

const $ = (s, root=document) => root.querySelector(s);
const fa = n => new Intl.NumberFormat("fa-IR").format(n);
const fmtDate = value => value ? new Intl.DateTimeFormat("fa-IR",{year:"numeric",month:"long",day:"numeric"}).format(new Date(value+"T12:00:00")) : "—";
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const titles = {home:"خانه",study:"مطالعه و استراحت",subjects:"مدیریت دروس",calendar:"برنامه‌های آینده",exams:"آزمون‌ها و نتایج",analytics:"چشم‌انداز",settings:"تنظیمات"};
let currentPage = "home", timerHandle = null, toastHandle = null;

function toast(message) {
  const el=$("#toast"); el.textContent=message; el.classList.add("show");
  clearTimeout(toastHandle); toastHandle=setTimeout(()=>el.classList.remove("show"),2600);
}
function nav(page) {
  if (!titles[page]) return;
  currentPage=page; $("#pageTitle").textContent=titles[page];
  document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  render();
  window.scrollTo({top:0,behavior:"smooth"});
}
document.addEventListener("click", e=>{
  const p=e.target.closest("[data-page]"); if(p){e.preventDefault();nav(p.dataset.page);return;}
  const go=e.target.closest("[data-go]"); if(go) nav(go.dataset.go);
  const action=e.target.closest("[data-action]"); if(action) handleAction(action.dataset.action, action);
});
$("#quickBackup").addEventListener("click", backup);

function card(label,value,unit,foot="") {
  return `<div class="card"><div class="stat-label">${label}</div><span class="stat-value">${value}</span><span class="stat-unit">${unit}</span>${foot?`<div class="stat-foot">${foot}</div>`:""}</div>`;
}
function intro(title,desc,action="") {
  return `<div class="page-intro"><div><h2>${title}</h2><p>${desc}</p></div>${action}</div>`;
}
function empty(text){return `<div class="empty">${text}</div>`}
function dateInput(name="date",value=todayISO(),label="تاریخ") {
  return `<div class="field"><label>${label}</label><input type="date" name="${name}" value="${value}" required></div>`;
}
function subjectOptions(subjects, selected="") {
  return `<option value="">انتخاب درس</option>`+subjects.map(s=>`<option value="${esc(s.id)}" ${s.id===selected?"selected":""}>${esc(s.name)}</option>`).join("");
}
async function statsToday() {
  const [sessions,tasks,subjects]=await Promise.all([all("sessions"),all("tasks"),all("subjects")]);
  const today=todayISO(), todaySessions=sessions.filter(s=>s.status==="completed" && s.date===today);
  const study=todaySessions.filter(s=>s.type==="study").reduce((a,s)=>a+(s.duration||0),0);
  const rest=todaySessions.filter(s=>s.type==="rest").reduce((a,s)=>a+(s.duration||0),0);
  return {study,rest,count:todaySessions.filter(s=>s.type==="study").length,tasks:tasks.filter(t=>t.date===today&&!t.done).length,subjects};
}
async function renderHome() {
  const s=await statsToday(), goal=Number((await get("settings","dailyGoal"))?.value||180);
  const pct=Math.min(100,Math.round(s.study/goal*100));
  const recent=(await all("sessions")).filter(x=>x.type==="study"&&x.status==="completed").sort((a,b)=>b.startedAt-a.startedAt).slice(0,5);
  return `<section class="welcome"><h2>مسیر پیشرفتت را بساز.</h2><p>هر جلسه مطالعه، یک قدم به هدفت نزدیک‌ترت می‌کند. امروز را با یک برنامه روشن شروع کن.</p></section>
  <div class="section-heading"><h3>گزارش امروز</h3><small>${fmtDate(todayISO())}</small></div>
  <div class="stats-grid">${card("زمان مطالعه",fa(Math.floor(s.study/60)), "ساعت و دقیقه",`${fa(s.study%60)} دقیقه`)}${card("جلسات مطالعه",fa(s.count),"جلسه")}${card("زمان استراحت",fa(s.rest),"دقیقه")}${card("کارهای باقی‌مانده",fa(s.tasks),"وظیفه")}</div>
  <div class="two-col" style="margin-top:15px">
    <div class="card"><div class="section-heading" style="margin-top:0"><h3>هدف روزانه</h3><span class="tag">${fa(pct)}٪</span></div><div class="stat-value">${fa(s.study)} <span class="stat-unit">از ${fa(goal)} دقیقه</span></div><div class="progress-track" style="margin-top:15px"><div class="progress-fill" style="width:${pct}%"></div></div><div class="stat-foot">برای تغییر هدف به تنظیمات برو.</div></div>
    <div class="card"><div class="section-heading" style="margin-top:0"><h3>شروع سریع</h3></div><p class="list-sub" style="margin:0 0 15px">ثبت یک جلسه مطالعه یا بررسی برنامه‌های امروز</p><div class="button-row"><button class="btn btn-primary" data-go="study">شروع مطالعه</button><button class="btn btn-secondary" data-go="calendar">برنامه‌ها</button></div></div>
  </div>
  <div class="section-heading"><h3>آخرین جلسات مطالعه</h3><button class="btn btn-quiet btn-sm" data-go="study">همه جلسات</button></div>
  <div class="card">${recent.length?`<div class="list">${recent.map(r=>`<div class="list-row"><div class="list-main"><div class="list-title">${esc(r.subjectName||"بدون درس")}</div><div class="list-sub">${fmtDate(r.date)} · ${fa(r.duration)} دقیقه</div></div><span class="tag green">ثبت‌شده</span></div>`).join("")}</div>`:empty("هنوز جلسه مطالعه‌ای ثبت نشده است.")}</div>`;
}
async function renderStudy() {
  const [subjects,sessions,active]=await Promise.all([all("subjects"),all("sessions"),get("settings","activeTimer")]);
  const study=sessions.filter(s=>s.type==="study"&&s.status==="completed").sort((a,b)=>b.startedAt-a.startedAt).slice(0,12);
  const rest=sessions.filter(s=>s.type==="rest"&&s.status==="completed").sort((a,b)=>b.startedAt-a.startedAt).slice(0,5);
  const isActive=!!active?.value, elapsed=isActive?Math.max(0,Math.floor((Date.now()-active.value.startedAt)/1000)):0;
  const display=seconds=>`${String(Math.floor(seconds/3600)).padStart(2,"0")}:${String(Math.floor(seconds%3600/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
  return `${intro("مطالعه و استراحت","جلسه‌هایت را ثبت کن؛ زمان‌ها در حافظه دستگاه ذخیره می‌شوند.")}
  <div class="two-col">
    <div class="card timer-wrap">
      <div class="timer-mode">${isActive?(active.value.type==="study"?"جلسه مطالعه در حال اجرا":"زمان استراحت در حال اجرا"):"آماده شروع"}</div>
      <div class="timer-display" id="timerDisplay">${display(elapsed)}</div>
      <div class="field" style="max-width:330px;margin:0 auto 15px;text-align:right"><label>درس جلسه</label><select id="timerSubject" ${isActive?"disabled":""}>${subjectOptions(subjects,active?.value?.subjectId||"")}</select></div>
      <div class="button-row" style="justify-content:center">
        ${!isActive?`<button class="btn btn-primary" data-action="start-study">شروع مطالعه</button><button class="btn btn-secondary" data-action="start-rest">شروع استراحت</button>`:`<button class="btn btn-primary" data-action="finish-timer">پایان و ثبت جلسه</button><button class="btn btn-danger" data-action="cancel-timer">لغو جلسه</button>`}
      </div>
      <p class="timer-note">با بستن مرورگر، زمان شروع ذخیره می‌ماند و پس از بازگشت محاسبه می‌شود.</p>
    </div>
    <div class="card"><div class="section-heading" style="margin-top:0"><h3>نکته ثبت زمان</h3></div><p class="list-sub" style="line-height:2.2">تایمر IVI زمان را بر اساس ساعت واقعی محاسبه می‌کند؛ بنابراین اگر صفحه بسته شود یا گوشی خاموش شود، در بازگشت مدت جلسه از زمان شروع تا زمان پایان محاسبه خواهد شد.</p><div class="tag gold">ثبت بر اساس زمان واقعی</div></div>
  </div>
  <div class="section-heading"><h3>تاریخچه مطالعه</h3><small>${fa(study.length)} جلسه اخیر</small></div>
  <div class="card">${study.length?`<div class="list">${study.map(s=>`<div class="list-row"><div class="list-main"><div class="list-title">${esc(s.subjectName||"بدون درس")}</div><div class="list-sub">${fmtDate(s.date)} · ${new Date(s.startedAt).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"})}</div></div><div class="list-actions"><span class="tag green">${fa(s.duration)} دقیقه</span><button class="btn btn-danger btn-sm" data-action="delete-session" data-id="${s.id}">حذف</button></div></div>`).join("")}</div>`:empty("هنوز جلسه‌ای ثبت نشده است.")}</div>
  <div class="section-heading"><h3>استراحت‌های ثبت‌شده</h3></div><div class="card">${rest.length?`<div class="list">${rest.map(s=>`<div class="list-row"><div class="list-title">${fmtDate(s.date)}</div><span class="tag">${fa(s.duration)} دقیقه</span></div>`).join("")}</div>`:empty("هنوز استراحتی ثبت نشده است.")}</div>`;
}
async function renderSubjects() {
  const subjects=await all("subjects");
  return `${intro("مدیریت دروس","درس‌ها را یک بار تعریف کن تا در ثبت مطالعه، آزمون و تحلیل‌ها مشترک باشند.")}
  <div class="two-col"><div class="card"><h3 style="font-size:14px;margin:0 0 17px">افزودن درس جدید</h3><form id="subjectForm"><div class="field"><label>نام درس</label><input name="name" maxlength="60" placeholder="مثلاً شیمی" required></div><div class="field" style="margin-top:12px"><label>توضیحات (اختیاری)</label><input name="note" maxlength="120" placeholder="هدف یا توضیح کوتاه"></div><div class="form-actions"><button class="btn btn-primary">افزودن درس</button></div></form></div>
  <div class="card"><div class="section-heading" style="margin-top:0"><h3>درس‌های ثبت‌شده</h3><span class="tag">${fa(subjects.length)} درس</span></div>${subjects.length?`<div class="list">${subjects.map(s=>`<div class="list-row"><div class="list-main"><div class="list-title">${esc(s.name)}</div><div class="list-sub">${esc(s.note||"بدون توضیحات")}</div></div><button class="btn btn-danger btn-sm" data-action="delete-subject" data-id="${s.id}">حذف</button></div>`).join("")}</div>`:empty("هنوز درسی اضافه نکرده‌ای.")}</div></div>`;
}
async function renderCalendar() {
  const tasks=(await all("tasks")).sort((a,b)=>a.date.localeCompare(b.date));
  return `${intro("برنامه‌های آینده","وظایف، امتحان‌ها و رویدادهای خود را ثبت و پیگیری کن.")}
  <div class="two-col"><div class="card"><h3 style="font-size:14px;margin:0 0 17px">افزودن برنامه</h3><form id="taskForm"><div class="field"><label>عنوان برنامه</label><input name="title" maxlength="90" placeholder="مثلاً مرور فصل دوم" required></div><div class="form-grid" style="margin-top:12px">${dateInput("date")}<div class="field"><label>ساعت (اختیاری)</label><input type="time" name="time"></div><div class="field"><label>نوع برنامه</label><select name="category"><option value="study">مطالعه</option><option value="exam">امتحان</option><option value="personal">شخصی</option><option value="other">سایر</option></select></div></div><div class="field" style="margin-top:12px"><label>توضیحات</label><textarea name="note" placeholder="جزئیات بیشتر..."></textarea></div><div class="form-actions"><button class="btn btn-primary">ثبت برنامه</button></div></form></div>
  <div class="card"><div class="section-heading" style="margin-top:0"><h3>فهرست برنامه‌ها</h3><span class="tag">${fa(tasks.filter(t=>!t.done).length)} باقی‌مانده</span></div>${tasks.length?`<div class="list">${tasks.map(t=>`<div class="list-row"><div class="list-main"><div class="list-title" style="${t.done?"text-decoration:line-through;color:var(--muted)":""}">${esc(t.title)}</div><div class="list-sub">${fmtDate(t.date)} ${t.time?`· ${esc(t.time)}`:""} · ${esc({study:"مطالعه",exam:"امتحان",personal:"شخصی",other:"سایر"}[t.category]||"سایر")}</div></div><div class="list-actions"><button class="btn btn-secondary btn-sm" data-action="toggle-task" data-id="${t.id}">${t.done?"بازگردانی":"انجام شد"}</button><button class="btn btn-danger btn-sm" data-action="delete-task" data-id="${t.id}">حذف</button></div></div>`).join("")}</div>`:empty("هنوز برنامه‌ای ثبت نشده است.")}</div></div>`;
}
async function renderExams() {
  const [exams,subjects]=await Promise.all([all("exams"),all("subjects")]);
  const sorted=exams.sort((a,b)=>b.date.localeCompare(a.date));
  return `${intro("آزمون‌ها و نتایج","نتیجه آزمون‌ها را ثبت کن تا سابقه عملکردت را در چشم‌انداز ببینی.")}
  <div class="two-col"><div class="card"><h3 style="font-size:14px;margin:0 0 17px">ثبت نتیجه آزمون</h3><form id="examForm"><div class="field"><label>عنوان آزمون</label><input name="title" required maxlength="80" placeholder="مثلاً آزمون فصل اول"></div><div class="form-grid" style="margin-top:12px">${dateInput("date")}<div class="field"><label>درس</label><select name="subjectId" required>${subjectOptions(subjects)}</select></div><div class="field"><label>نمره کسب‌شده</label><input name="score" type="number" min="0" step="0.01" required placeholder="مثلاً ۱۸"></div><div class="field"><label>نمره از</label><input name="outOf" type="number" min="0.01" step="0.01" value="20" required></div></div><div class="field" style="margin-top:12px"><label>یادداشت</label><textarea name="note" placeholder="نقاط قوت و ضعف..."></textarea></div><div class="form-actions"><button class="btn btn-primary">ثبت آزمون</button></div></form></div>
  <div class="card"><div class="section-heading" style="margin-top:0"><h3>سوابق آزمون</h3><span class="tag">${fa(exams.length)} آزمون</span></div>${sorted.length?`<div class="list">${sorted.map(e=>`<div class="list-row"><div class="list-main"><div class="list-title">${esc(e.title)}</div><div class="list-sub">${esc(e.subjectName)} · ${fmtDate(e.date)}${e.note?`<br>${esc(e.note)}`:""}</div></div><div class="list-actions"><span class="tag gold">${fa(e.score)} / ${fa(e.outOf)}</span><button class="btn btn-danger btn-sm" data-action="delete-exam" data-id="${e.id}">حذف</button></div></div>`).join("")}</div>`:empty("هنوز نتیجه‌ای ثبت نشده است.")}</div></div>`;
}
async function renderAnalytics() {
  const [sessions,exams,tasks,subjects]=await Promise.all([all("sessions"),all("exams"),all("tasks"),all("subjects")]);
  const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;});
  const mins=days.map(day=>sessions.filter(s=>s.type==="study"&&s.status==="completed"&&s.date===day).reduce((a,s)=>a+s.duration,0));
  const max=Math.max(60,...mins);
  const total=sessions.filter(s=>s.type==="study"&&s.status==="completed").reduce((a,s)=>a+s.duration,0);
  const rest=sessions.filter(s=>s.type==="rest"&&s.status==="completed").reduce((a,s)=>a+s.duration,0);
  const completed=tasks.filter(t=>t.done).length;
  const avg=exams.length?exams.reduce((a,e)=>a+(e.score/e.outOf*100),0)/exams.length:0;
  const subjectBars=subjects.map(s=>({name:s.name,minutes:sessions.filter(x=>x.type==="study"&&x.subjectId===s.id&&x.status==="completed").reduce((a,x)=>a+x.duration,0)})).sort((a,b)=>b.minutes-a.minutes);
  return `${intro("چشم‌انداز عملکرد","نمای کلی از فعالیت‌ها و روند مطالعه ثبت‌شده در دستگاه.")}
  <div class="stats-grid">${card("کل زمان مطالعه",fa(Math.floor(total/60)),"ساعت و دقیقه",`${fa(total%60)} دقیقه`)}${card("زمان استراحت",fa(rest),"دقیقه")}${card("میانگین درصد آزمون",fa(Math.round(avg)),"درصد")}${card("وظایف انجام‌شده",fa(completed),"وظیفه")}</div>
  <div class="two-col" style="margin-top:15px"><div class="card"><div class="section-heading" style="margin-top:0"><h3>ساعات مطالعه در ۷ روز اخیر</h3><small>بر اساس جلسات ثبت‌شده</small></div><div class="chart">${mins.map((m,i)=>`<div class="chart-col"><span class="chart-value">${m?fa(Math.round(m/60*10)/10):""}</span><div class="chart-bar" style="height:${Math.max(2,m/max*125)}px"></div><span class="chart-label">${new Intl.DateTimeFormat("fa-IR",{weekday:"short"}).format(new Date(days[i]+"T12:00:00"))}</span></div>`).join("")}</div></div>
  <div class="card"><div class="section-heading" style="margin-top:0"><h3>مطالعه به تفکیک درس</h3></div>${subjectBars.length?`<div class="list">${subjectBars.map(s=>`<div><div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:7px"><span>${esc(s.name)}</span><span class="list-sub">${fa(s.minutes)} دقیقه</span></div><div class="progress-track"><div class="progress-fill" style="width:${total?Math.min(100,s.minutes/total*100):0}%"></div></div></div>`).join("")}</div>`:empty("برای مشاهده تحلیل درس‌ها، ابتدا درس اضافه و جلسه مطالعه ثبت کن.")}</div></div>
  <div class="section-heading"><h3>نکته درباره داده‌ها</h3></div><div class="card"><p class="list-sub" style="line-height:2.2;margin:0">این گزارش‌ها فقط از اطلاعاتی محاسبه می‌شوند که در IVI ثبت کرده‌ای. با حذف داده‌ها یا پاک‌کردن اطلاعات مرورگر، سوابق محلی ممکن است از بین بروند؛ از بخش تنظیمات نسخه پشتیبان بگیر.</p></div>`;
}
async function renderSettings() {
  const goal=Number((await get("settings","dailyGoal"))?.value||180);
  const active=await get("settings","activeTimer");
  return `${intro("تنظیمات","مدیریت هدف روزانه، اعلان‌ها و نسخه پشتیبان اطلاعات.")}
  <div class="two-col"><div class="card"><h3 style="font-size:14px;margin:0 0 16px">هدف روزانه مطالعه</h3><form id="goalForm"><div class="field"><label>هدف به دقیقه</label><input name="goal" type="number" min="1" max="1440" value="${goal}" required></div><div class="form-actions"><button class="btn btn-primary">ذخیره هدف</button></div></form></div>
  <div class="card"><h3 style="font-size:14px;margin:0 0 10px">اطلاعات برنامه</h3><div class="list-sub" style="line-height:2.2">نام برنامه: IVI<br>نسخه: ۱.۰.۰<br>توسعه‌دهنده: Mahdi Rahimi<br>نوع ذخیره‌سازی: محلی روی همین دستگاه<br>وضعیت تایمر: ${active?.value?"جلسه فعال":"بدون جلسه فعال"}</div></div></div>
  <div class="section-heading"><h3>پشتیبان‌گیری و بازیابی</h3></div><div class="card"><p class="list-sub" style="line-height:2;margin:0 0 15px">یک فایل JSON از درس‌ها، جلسات، برنامه‌ها، آزمون‌ها و تنظیمات تهیه کن. برای بازیابی، فایل پشتیبان IVI را انتخاب کن. بازیابی، اطلاعات فعلی را با اطلاعات فایل جایگزین می‌کند.</p><div class="button-row"><button class="btn btn-primary" data-action="backup">دریافت نسخه پشتیبان</button><label class="btn btn-secondary" for="restoreFile">بازیابی نسخه پشتیبان</label><input id="restoreFile" type="file" accept="application/json,.json" hidden></div></div>
  <div class="section-heading"><h3>اعلان‌ها</h3></div><div class="card"><p class="list-sub" style="line-height:2;margin:0 0 13px">اعلان‌ها به پشتیبانی مرورگر و اجازه سیستم‌عامل وابسته‌اند. یادآوری دقیق در زمان مشخص، در همه گوشی‌ها و حالت‌های بسته بودن برنامه تضمین‌شده نیست.</p><button class="btn btn-secondary" data-action="notifications">فعال‌سازی اجازه اعلان</button></div>
  <div class="section-heading"><h3>حذف اطلاعات</h3></div><div class="card"><p class="list-sub" style="margin:0 0 13px">این کار تمام درس‌ها، جلسات، برنامه‌ها، آزمون‌ها و تنظیمات ذخیره‌شده را پاک می‌کند.</p><button class="btn btn-danger" data-action="clear-data">پاک‌کردن تمام اطلاعات</button></div>`;
}
async function render() {
  const content=$("#appContent");
  content.innerHTML = currentPage==="home"?await renderHome():
    currentPage==="study"?await renderStudy():
    currentPage==="subjects"?await renderSubjects():
    currentPage==="calendar"?await renderCalendar():
    currentPage==="exams"?await renderExams():
    currentPage==="analytics"?await renderAnalytics():await renderSettings();
  const restore=$("#restoreFile");
  if(restore) restore.addEventListener("change", restoreBackup);
  if(currentPage==="study") startDisplayLoop();
}
function startDisplayLoop() {
  clearInterval(timerHandle);
  timerHandle=setInterval(async()=>{
    const active=await get("settings","activeTimer");
    const display=$("#timerDisplay");
    if(!active?.value||!display)return;
    const sec=Math.max(0,Math.floor((Date.now()-active.value.startedAt)/1000));
    display.textContent=[Math.floor(sec/3600),Math.floor(sec%3600/60),sec%60].map(n=>String(n).padStart(2,"0")).join(":");
  },1000);
}
async function handleAction(action, button) {
  const id=button.dataset.id;
  if(action==="start-study"||action==="start-rest"){
    if(action==="start-study"&&!(await all("subjects")).length){toast("ابتدا در بخش مدیریت دروس، یک درس اضافه کن.");return;}
    const subjects=await all("subjects"), subjectId=$("#timerSubject")?.value||"";
    const subject=subjects.find(s=>s.id===subjectId);
    await put("settings",{id:"activeTimer",value:{type:action==="start-study"?"study":"rest",startedAt:Date.now(),date:todayISO(),subjectId,subjectName:subject?.name||"استراحت"}});
    toast("تایمر شروع شد.");await render();return;
  }
  if(action==="finish-timer"){
    const active=await get("settings","activeTimer");if(!active?.value)return;
    const a=active.value, duration=Math.max(1,Math.round((Date.now()-a.startedAt)/60000));
    await put("sessions",{id:uid(),type:a.type,status:"completed",startedAt:a.startedAt,endedAt:Date.now(),date:a.date,subjectId:a.subjectId,subjectName:a.subjectName,duration});
    await remove("settings","activeTimer");toast(`جلسه با ${fa(duration)} دقیقه ثبت شد.`);await render();return;
  }
  if(action==="cancel-timer"){if(confirm("جلسه فعال لغو شود؟")){await remove("settings","activeTimer");toast("تایمر لغو شد.");await render();}return;}
  if(action==="delete-session"||action==="delete-subject"||action==="delete-task"||action==="delete-exam"){
    if(!confirm("از حذف این مورد مطمئنی؟"))return;
    const store=action==="delete-session"?"sessions":action==="delete-subject"?"subjects":action==="delete-task"?"tasks":"exams";
    await remove(store,id);toast("مورد حذف شد.");await render();return;
  }
  if(action==="toggle-task"){const task=await get("tasks",id);if(task){task.done=!task.done;await put("tasks",task);await render();}return;}
  if(action==="backup"){await backup();return;}
  if(action==="notifications"){
    if(!("Notification" in window)){toast("این مرورگر از اعلان پشتیبانی نمی‌کند.");return;}
    const permission=await Notification.requestPermission();toast(permission==="granted"?"اجازه اعلان فعال شد.":"اجازه اعلان داده نشد.");return;
  }
  if(action==="clear-data"){
    if(!confirm("تمام اطلاعات IVI برای همیشه پاک شود؟ قبل از ادامه نسخه پشتیبان بگیر."))return;
    const db=await (await import("./core/db.js")).clearAll; await db();toast("اطلاعات پاک شد.");await nav("home");return;
  }
}
document.addEventListener("submit",async e=>{
  e.preventDefault();const form=e.target,fd=new FormData(form);
  if(form.id==="subjectForm"){
    const name=String(fd.get("name")||"").trim();if(!name)return;
    const subjects=await all("subjects");if(subjects.some(s=>s.name.toLowerCase()===name.toLowerCase())){toast("این درس قبلاً ثبت شده است.");return;}
    await put("subjects",{id:uid(),name,note:String(fd.get("note")||"").trim(),createdAt:Date.now()});toast("درس اضافه شد.");await render();return;
  }
  if(form.id==="taskForm"){
    await put("tasks",{id:uid(),title:String(fd.get("title")).trim(),date:fd.get("date"),time:fd.get("time"),category:fd.get("category"),note:String(fd.get("note")||"").trim(),done:false,createdAt:Date.now()});toast("برنامه ثبت شد.");await render();return;
  }
  if(form.id==="examForm"){
    const subject=(await all("subjects")).find(s=>s.id===fd.get("subjectId"));
    const score=Number(fd.get("score")),outOf=Number(fd.get("outOf"));
    if(!subject||outOf<=0||score<0||score>outOf){toast("نمره و درس را بررسی کن.");return;}
    await put("exams",{id:uid(),title:String(fd.get("title")).trim(),date:fd.get("date"),subjectId:subject.id,subjectName:subject.name,score,outOf,note:String(fd.get("note")||"").trim(),createdAt:Date.now()});toast("نتیجه آزمون ثبت شد.");await render();return;
  }
  if(form.id==="goalForm"){
    const goal=Number(fd.get("goal"));if(goal<1||goal>1440){toast("هدف باید بین ۱ تا ۱۴۴۰ دقیقه باشد.");return;}
    await put("settings",{id:"dailyGoal",value:goal});toast("هدف روزانه ذخیره شد.");await render();return;
  }
});
async function backup(){
  try{
    const data=await exportAll(),blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`ivi-backup-${todayISO()}.json`;a.click();URL.revokeObjectURL(url);toast("نسخه پشتیبان آماده شد.");
  }catch(e){console.error(e);toast("تهیه نسخه پشتیبان ناموفق بود.");}
}
async function restoreBackup(e){
  const file=e.target.files?.[0];if(!file)return;
  if(!confirm("بازیابی، اطلاعات فعلی را جایگزین می‌کند. ادامه می‌دهی؟")){e.target.value="";return;}
  try{const data=JSON.parse(await file.text());await importAll(data);toast("اطلاعات بازیابی شد.");await render();}
  catch(err){console.error(err);toast(err.message||"فایل پشتیبان قابل بازیابی نیست.");}
  e.target.value="";
}
$("#todayLabel").textContent=new Intl.DateTimeFormat("fa-IR",{weekday:"long",year:"numeric",month:"long",day:"numeric"}).format(new Date());
await render();
if("serviceWorker" in navigator && location.protocol!=="file:"){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(err=>console.warn("Service worker:",err)));
}
