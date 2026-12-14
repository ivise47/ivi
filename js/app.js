import {all,get,put,remove,clearAll,exportAll,importAll} from "./core/db.js";
let page="home",timerTick=null,monthCursor=new Date(),dateOverride=null,selectedDate=isoToday(),calendarExpanded=false;
const $=s=>document.querySelector(s),uid=()=>crypto.randomUUID(),fa=n=>Number(n||0).toLocaleString("fa-IR");
function isoToday(){if(dateOverride)return dateOverride;const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function localDate(s){return new Date(`${s}T12:00:00`);}
function dateFa(s){return new Intl.DateTimeFormat("fa-IR-u-ca-persian",{year:"numeric",month:"long",day:"numeric"}).format(localDate(s));}
function timeFa(ms){return new Date(ms).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"});}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(s){const t=$("#toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600);}
function intro(title,sub){return `<div class="intro"><h2>${title}</h2><p>${sub}</p></div>`;}
function empty(s){return `<div class="empty">${s}</div>`;}

function enhanceSelects(){document.querySelectorAll(".field select:not([data-enhanced])").forEach(select=>{select.dataset.enhanced="true";const wrap=document.createElement("div");wrap.className="select-wrap";select.parentNode.insertBefore(wrap,select);wrap.appendChild(select);select.classList.add("native-select-source");const trigger=document.createElement("button");trigger.type="button";trigger.className="select-trigger";trigger.setAttribute("aria-haspopup","listbox");trigger.setAttribute("aria-expanded","false");const menu=document.createElement("div");menu.className="select-menu";menu.setAttribute("role","listbox");const refresh=()=>{const option=select.options[select.selectedIndex];trigger.textContent=option?.textContent||"انتخاب کن";menu.querySelectorAll("button").forEach((b,i)=>{b.classList.toggle("selected",select.options[i]?.value===select.value);b.setAttribute("aria-selected",String(select.options[i]?.value===select.value));});};[...select.options].forEach((option,index)=>{const item=document.createElement("button");item.type="button";item.className="select-option";item.textContent=option.textContent;item.disabled=option.disabled;item.addEventListener("click",()=>{select.selectedIndex=index;select.dispatchEvent(new Event("change",{bubbles:true}));refresh();menu.classList.remove("open");trigger.setAttribute("aria-expanded","false");});menu.appendChild(item);});trigger.addEventListener("click",()=>{const open=!menu.classList.contains("open");document.querySelectorAll(".select-menu.open").forEach(m=>m.classList.remove("open"));menu.classList.toggle("open",open);trigger.setAttribute("aria-expanded",String(open));});select.addEventListener("change",refresh);wrap.append(trigger,menu);refresh();});}
function minutesLabel(m){return `${fa(Math.floor(m/60))} ساعت و ${fa(m%60)} دقیقه`;}
function subjectSelect(subjects,name="subjectId"){return `<select name="${name}" required>${subjects.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select>`;}
async function prefs(){return {goal:Number((await get("settings","dailyGoal"))?.value||420),theme:(await get("settings","theme"))?.value||"dark"};}
async function applyTheme(){const p=await prefs();document.documentElement.dataset.theme=p.theme;document.querySelector('meta[name="theme-color"]')?.setAttribute("content",p.theme==="dark"?"#07131d":"#e9f0f3");}
function dialog(message,{title="IVI",confirm=false,accept="باشه",cancel="انصراف"}={}){return new Promise(resolve=>{const root=$("#iviDialog"),ok=$("#dialogAccept"),no=$("#dialogCancel");$("#dialogTitle").textContent=title;$("#dialogMessage").textContent=message;ok.textContent=accept;no.textContent=cancel;no.hidden=!confirm;root.hidden=false;const finish=value=>{root.hidden=true;ok.removeEventListener("click",yes);no.removeEventListener("click",nope);resolve(value);};const yes=()=>finish(true),nope=()=>finish(false);ok.addEventListener("click",yes);no.addEventListener("click",nope);});}
async function sessionsFor(date){return (await all("sessions")).filter(x=>x.date===date&&x.status!=="deleted");}
async function taskFor(date){return (await all("tasks")).filter(x=>x.date===date);}
function sessionName(s){return s.type==="rest"?(s.label||"استراحت"):(s.subjectName||"مطالعه");}
function duration(s){return Math.max(0,Number(s.duration)||0);}
async function renderHome(){
 const [p,subjects,sessions,tasks,notes,active]=await Promise.all([prefs(),all("subjects"),sessionsFor(isoToday()),taskFor(isoToday()),get("notes",isoToday()),get("settings","activeTimer")]);
 const goalRecord=await get("goals",isoToday());
 const dailyGoal=Number(goalRecord?.minutes||p.goal);
 const study=sessions.filter(s=>s.type==="study").reduce((a,s)=>a+duration(s),0);
 const rest=sessions.filter(s=>s.type==="rest").reduce((a,s)=>a+duration(s),0);
 const pct=dailyGoal?Math.round(study/dailyGoal*100):0;
 const timeline=[...sessions.map(s=>({...s,kind:"session"})),...tasks.filter(t=>t.time&&!t.done).map(t=>({...t,kind:"task",startedAt:new Date(`${t.date}T${t.time}`).getTime(),duration:0}))].sort((a,b)=>(a.startedAt||0)-(b.startedAt||0));
 const subjectOpts=subjects.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("");
 const activeData=active?.value,elapsed=activeData?Math.max(0,Math.floor((Date.now()-activeData.startedAt)/1000)):0;
 const clock=[Math.floor(elapsed/3600),Math.floor(elapsed%3600/60),elapsed%60].map(n=>String(n).padStart(2,"0")).join(":");
 return `${intro("امروزت در یک نگاه","پیشرفت، هدف و زمان استراحت امروز.")}
 <section class="hero glass"><div class="ring" style="--progress:${Math.min(100,pct)}%"><div><strong>${fa(pct)}٪</strong><small>تحقق هدف</small></div></div><div class="hero-summary"><h2>هدف امروز</h2><p>هدف مطالعه: ${minutesLabel(dailyGoal)}</p><div class="hero-metrics"><div class="metric"><b>${minutesLabel(study)}</b><small>مطالعه‌شده</small></div><div class="metric"><b>${minutesLabel(Math.max(0,dailyGoal-study))}</b><small>باقی‌مانده</small></div><div class="metric"><b>${minutesLabel(rest)}</b><small>استراحت</small></div></div></div></section>
 <section class="card activity-card"><div class="section-head activity-heading"><div><h3>ثبت فعالیت</h3><p class="muted">روش ثبت زمانت را انتخاب کن.</p></div><div class="mode-switch" role="group" aria-label="روش ثبت فعالیت"><button type="button" class="mode-button active" data-activity-mode="timer" aria-pressed="true">تایمر</button><button type="button" class="mode-button" data-activity-mode="manual" aria-pressed="false">دستی</button></div></div>
 <div class="activity-panel active" data-activity-panel="timer">
 ${activeData?`<div class="active-timer-state"><span class="live-dot"></span><span>${activeData.type==="study"?"مطالعه در حال انجام":"استراحت در حال انجام"}</span></div><div class="timer" id="timerDisplay">${clock}</div><p class="muted timer-context">${esc(activeData.subjectName||"استراحت")}${activeData.activity?` · ${esc(activeData.activity)}`:""} · شروع ${timeFa(activeData.startedAt)}</p><div class="btnrow timer-actions"><button class="btn primary" data-action="stop-timer">پایان و ثبت فعالیت</button><button class="btn danger" data-action="cancel-timer">لغو تایمر</button></div>`:
 `<form id="timerStartForm"><div class="timer" id="timerDisplay">00:00:00</div><div class="activity-fields"><div class="field"><label>نوع فعالیت</label><select name="type" id="timerType"><option value="study">مطالعه</option><option value="rest">استراحت</option></select></div><div class="field" id="timerSubjectWrap"><label>درس</label><select name="subjectId">${subjectOpts}</select></div><div class="field" id="timerKindWrap"><label>نوع مطالعه</label><select name="activity"><option>آموزشی</option><option>تستی</option><option>تشریحی</option><option>مرور</option><option>حل تمرین</option><option>آزمون آزمایشی</option></select></div><div class="field"><label>مبحث (اختیاری)</label><input name="topic" maxlength="100" placeholder="مثلاً فصل دوم"></div></div><button class="btn primary activity-submit" ${subjects.length?"":"disabled"}>شروع تایمر</button>${subjects.length?"":"<p class=\"muted\">برای ثبت مطالعه، ابتدا از تنظیمات یک درس اضافه کن.</p>"}</form>`}
 </div>
 <div class="activity-panel" data-activity-panel="manual" hidden><form id="manualForm"><div class="activity-fields"><div class="field"><label>نوع فعالیت</label><select name="type" id="manualType"><option value="study">مطالعه</option><option value="rest">استراحت</option></select></div><div class="field" id="manualSubjectWrap"><label>درس</label>${subjects.length?subjectSelect(subjects):'<div class="muted">ابتدا در تنظیمات یک درس اضافه کن.</div>'}</div><div class="field" id="manualActivityWrap"><label>نوع مطالعه</label><select name="activity"><option>آموزشی</option><option>تستی</option><option>تشریحی</option><option>مرور</option><option>حل تمرین</option><option>آزمون آزمایشی</option></select></div><div class="field"><label>مدت (دقیقه)</label><input name="duration" type="number" min="1" max="1440" required placeholder="مثلاً ۶۰"></div><div class="field"><label>ساعت شروع (اختیاری)</label><input name="time" type="time"></div><div class="field"><label>توضیح / مبحث (اختیاری)</label><input name="note" maxlength="120" placeholder="مثلاً فصل سوم"></div></div><button class="btn primary activity-submit" ${subjects.length?"":"disabled"}>ثبت فعالیت</button></form></div>
 </section>
 <div class="section-head"><h3>تایم‌لاین امروز</h3><span class="muted">${dateFa(isoToday())}</span></div><div class="card">${timeline.length?`<div class="timeline">${timeline.map(x=>`<div class="time-row"><b>${esc(x.kind==="task"?x.title:sessionName(x))}</b><div class="muted">${x.kind==="task"?`${x.time} · برنامه‌ریزی‌شده`:`${timeFa(x.startedAt)} تا ${timeFa(x.endedAt)} · ${fa(x.duration)} دقیقه · ${esc(x.activity||"")}`}</div></div>`).join("")}</div>`:empty("بعد از ثبت فعالیت‌ها، زمان‌بندی امروزت اینجا نمایش داده می‌شود.")}</div>
 <div class="home-shortcuts"><button class="home-shortcut" type="button" data-action="toggle-home-tasks" aria-expanded="false"><span class="shortcut-icon">☷</span><span>کارهای امروز</span>${tasks.length?`<span class="shortcut-count">${fa(tasks.length)}</span>`:""}</button><button class="home-shortcut" type="button" data-action="toggle-home-note" aria-expanded="false"><span class="shortcut-icon">✎</span><span>${notes?.text?"ویرایش یادداشت":"افزودن یادداشت"}</span></button></div>
 <div class="card home-collapsible" id="homeTasksPanel" hidden>${tasks.length?`<div class="list">${tasks.map(t=>`<div class="item"><div class="item-main"><div class="item-title" style="${t.done?"text-decoration:line-through":""}">${esc(t.title)}</div><div class="muted">${t.time||"بدون ساعت"} · ${esc(t.category||"شخصی")}</div></div><div class="item-actions"><button class="btn" data-action="toggle-task" data-id="${t.id}">${t.done?"بازگردانی":"انجام شد"}</button>${!t.done?`<button class="btn" data-action="defer-task" data-id="${t.id}">موکول به فردا</button>`:""}</div></div>`).join("")}</div>`:`${empty("برای امروز کاری ثبت نکرده‌ای.")}<button class="btn primary" data-go="calendar">افزودن کار از تقویم</button>`}</div>
 <div class="card home-collapsible" id="homeNotePanel" hidden><form id="todayNoteForm"><div class="field"><textarea name="text" rows="4" maxlength="2000" placeholder="یادداشت امروزت...">${esc(notes?.text||"")}</textarea></div><button class="btn primary" type="submit">ذخیره یادداشت</button></form></div>
 <div class="section-head"><h3>پایان روز</h3></div><div class="card day-close-card"><p class="muted">با پایان روز، گزارش امروز ثبت می‌شود.</p><button class="btn primary" data-action="close-day">پایان روز و مشاهده گزارش</button></div>`;
}

function jalaliParts(date){const p=new Intl.DateTimeFormat("fa-IR-u-ca-persian",{year:"numeric",month:"numeric",day:"numeric"}).formatToParts(date);return Object.fromEntries(p.filter(x=>x.type!=="literal").map(x=>[x.type,Number(x.value.replace(/[۰-۹]/g,c=>"۰۱۲۳۴۵۶۷۸۹".indexOf(c)))]));}
function persianMonthDates(anchor){const p=jalaliParts(anchor),out=[];const base=new Date(anchor.getFullYear()-1,0,1);for(let i=0;i<740;i++){const d=new Date(base);d.setDate(base.getDate()+i);const q=jalaliParts(d);if(q.year===p.year&&q.month===p.month)out.push({date:isoFrom(d),day:q.day,weekday:d.getDay()});}return {parts:p,dates:out};}
async function renderCalendar(){
 const {dates:monthDates}=persianMonthDates(monthCursor),tasks=await all("tasks"),notes=await all("notes");
 const taskDates=new Set(tasks.map(t=>t.date)),noteDates=new Set(notes.filter(n=>n.text).map(n=>n.id));
 const headers=["ش","ی","د","س","چ","پ","ج"];
 let visibleDates,calendarCells="",monthName=new Intl.DateTimeFormat("fa-IR-u-ca-persian",{year:"numeric",month:"long"}).format(monthCursor);
 if(calendarExpanded){
  const first=monthDates[0]?.weekday??6,offset=(first+1)%7;
  const cells=Array.from({length:offset},()=>'<div class="day blank"></div>');
  for(const date of monthDates){const day=jalaliParts(localDate(date.date)).day;cells.push(`<button class="day ${date.date===isoToday()?"today":""} ${date.date===selectedDate?"selected":""}" data-date="${date.date}">${fa(day)}${taskDates.has(date.date)||noteDates.has(date.date)?'<i></i>':""}</button>`);}
  visibleDates=monthDates;calendarCells=cells.join("");
 }else{
  const first=localDate(selectedDate);first.setDate(first.getDate()-((first.getDay()+1)%7));
  visibleDates=Array.from({length:7},(_,i)=>{const d=new Date(first);d.setDate(first.getDate()+i);const date=isoFrom(d);return {date,day:jalaliParts(d).day};});
  calendarCells=visibleDates.map(x=>`<button class="day week-day ${x.date===isoToday()?"today":""} ${x.date===selectedDate?"selected":""}" data-date="${x.date}">${fa(x.day)}${taskDates.has(x.date)||noteDates.has(x.date)?'<i></i>':""}</button>`).join("");
  monthName=`هفته ${dateFa(visibleDates[0].date)} تا ${dateFa(visibleDates[6].date)}`;
 }
 const dayTasks=tasks.filter(t=>t.date===selectedDate),dayNote=await get("notes",selectedDate),goal=await get("goals",selectedDate),defaultGoal=await prefs();
 return `${intro("تقویم و برنامه‌ریزی","روز موردنظرت را انتخاب کن و کارها، اولویت‌ها و یادداشت همان روز را ثبت کن.")}
 <div class="card calendar-card"><div class="section-head calendar-toolbar"><button class="btn" data-action="month-prev">‹ قبلی</button><h3>${monthName}</h3><button class="btn" data-action="month-next">بعدی ›</button></div><div class="calendar">${headers.map(h=>`<div class="cal-head">${h}</div>`).join("")}${calendarCells}</div><button class="calendar-expand" type="button" data-action="toggle-calendar-view" aria-expanded="${calendarExpanded}">${calendarExpanded?"▲ نمایش هفته":"▼ نمایش ماه"}</button></div>
 <div class="section-head"><h3>هدف مطالعه ${dateFa(selectedDate)}</h3></div><div class="card"><button class="btn collapse-trigger" type="button" data-action="toggle-panel" data-target="dateGoalForm" aria-expanded="false">تنظیم هدف این روز</button><form id="dateGoalForm" class="collapsible-form" hidden><p class="muted">اگر برای این روز هدف جداگانه تعیین نکنی، هدف پیش‌فرض تنظیمات اعمال می‌شود.</p><div class="grid2"><div class="field"><label>هدف این روز (ساعت)</label><input name="hours" type="number" min="0.25" max="24" step="0.25" value="${(Number(goal?.minutes||0)/60)||""}" placeholder="خالی = هدف پیش‌فرض"></div><div class="field"><label>هدف پیش‌فرض</label><input value="${fa(defaultGoal.goal/60)} ساعت" disabled></div></div><button class="btn primary">ذخیره هدف این روز</button><button class="btn" type="button" data-action="clear-date-goal">استفاده از هدف پیش‌فرض</button></form></div>
 <div class="section-head"><h3>برنامه ${dateFa(selectedDate)}</h3></div><div class="grid2 calendar-task-grid"><section class="card"><button class="btn collapse-trigger" type="button" data-action="toggle-panel" data-target="taskFormPanel" aria-expanded="false">＋ افزودن کار</button><div id="taskFormPanel" hidden><form id="taskForm"><input type="hidden" name="date" value="${selectedDate}"><div class="field"><label>عنوان</label><input name="title" required maxlength="100" placeholder="عنوان کار"></div><div class="grid2"><div class="field"><label>ساعت شروع</label><input name="time" type="time"></div><div class="field"><label>ساعت پایان</label><input name="endTime" type="time"></div></div><div class="grid2"><div class="field"><label>دسته</label><select name="category"><option>درسی</option><option>شخصی</option><option>غیرشخصی</option><option>سایر</option></select></div><div class="field"><label>اولویت</label><select name="priority"><option value="high">زیاد</option><option value="medium" selected>متوسط</option><option value="low">کم</option></select></div></div><div class="field"><label>یادآوری</label><input name="reminder" type="time"></div><div class="field"><label>توضیحات</label><textarea name="note"></textarea></div><button class="btn primary">ثبت کار</button></form></div></section>
 <section class="card"><h3>کارهای این روز</h3>${dayTasks.length?`<div class="list">${dayTasks.map(t=>`<div class="item"><div class="item-main"><b class="item-title">${esc(t.title)}</b><div class="muted">${t.time||"بدون ساعت"} ${t.endTime?`تا ${t.endTime}`:""} · ${esc(t.category)} · اولویت ${t.priority==="high"?"زیاد":t.priority==="low"?"کم":"متوسط"}</div></div><div class="item-actions"><button class="btn" data-action="toggle-task" data-id="${t.id}">${t.done?"باز":"انجام شد"}</button>${!t.done?`<button class="btn" data-action="defer-task" data-id="${t.id}">فردا</button>`:""}<button class="btn danger" data-action="delete-task" data-id="${t.id}">حذف</button></div></div>`).join("")}</div>`:empty("برای این روز کاری ثبت نشده است.")}</section></div>
 <div class="section-head"><h3>یادداشت روزانه</h3></div><div class="card"><button class="btn collapse-trigger" type="button" data-action="toggle-panel" data-target="dayNotePanel" aria-expanded="false">${dayNote?.text?"ویرایش یادداشت روزانه":"افزودن یادداشت روزانه"}</button><div id="dayNotePanel" hidden><form id="noteForm"><div class="field"><textarea name="text" placeholder="یادداشت‌های مربوط به ${dateFa(selectedDate)}...">${esc(dayNote?.text||"")}</textarea></div><button class="btn primary">ذخیره یادداشت</button></form></div></div>`;
}
async function renderAnalytics(){
 const [ss,subjects,exams,tasks]=await Promise.all([all("sessions"),all("subjects"),all("exams"),all("tasks")]);
 const period=(await get("settings","analyticsPeriod"))?.value||"30";
 const end=localDate(isoToday()),start=localDate(isoToday());if(period==="all")start.setFullYear(2000);else start.setDate(start.getDate()-Number(period)+1);
 const from=isoFrom(start),to=isoFrom(end),filtered=ss.filter(s=>s.type==="study"&&s.date>=from&&s.date<=to),rests=ss.filter(s=>s.type==="rest"&&s.date>=from&&s.date<=to);
 const total=filtered.reduce((a,s)=>a+s.duration,0),rest=rests.reduce((a,s)=>a+s.duration,0),avg=exams.length?exams.reduce((a,e)=>a+(Number.isFinite(e.percent)?e.percent:(e.score/e.outOf*100)),0)/exams.length:0;
 const grouped=subjects.map(sub=>({sub,mins:filtered.filter(s=>s.subjectId===sub.id).reduce((a,s)=>a+s.duration,0)})).sort((a,b)=>b.mins-a.mins);
 const daily=[];for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1)){const key=isoFrom(d);daily.push({key,mins:filtered.filter(s=>s.date===key).reduce((a,s)=>a+s.duration,0)});}
 const visibleDaily=daily.slice(-30);
 const chartMax=Math.max(60,...visibleDaily.map(x=>Math.max(0,Number(x.mins)||0)));
 const activityTypes=["آموزشی","تستی","تشریحی","مرور","حل تمرین","آزمون آزمایشی"];
 const examAvgBySubject=subjects.map(s=>({s,arr:exams.filter(e=>e.subjectId===s.id)})).filter(x=>x.arr.length);
 return `${intro("چشم‌انداز","روند مطالعه و عملکردت را در بازه‌های زمانی مختلف بررسی کن.")}
 <div class="card analytics-filter-card"><div class="field"><label>بازه زمانی مشترک نمودارها</label><select id="analyticsPeriod"><option value="7" ${period==="7"?"selected":""}>۷ روز اخیر</option><option value="30" ${period==="30"?"selected":""}>۳۰ روز اخیر</option><option value="90" ${period==="90"?"selected":""}>۳ ماه اخیر</option><option value="180" ${period==="180"?"selected":""}>۶ ماه اخیر</option><option value="365" ${period==="365"?"selected":""}>امسال / ۱۲ ماه اخیر</option><option value="all" ${period==="all"?"selected":""}>تمام مدت</option></select></div></div>
 <div class="stats" style="margin-top:13px"><div class="card stat"><small>مجموع مطالعه</small><b>${minutesLabel(total)}</b></div><div class="card stat"><small>مجموع استراحت</small><b>${minutesLabel(rest)}</b></div><div class="card stat"><small>نسبت استراحت به مطالعه</small><b>${total?fa(Math.round(rest/total*100)):"۰"}٪</b></div><div class="card stat"><small>میانگین درصد آزمون‌ها</small><b>${fa(Math.round(avg))}٪</b></div></div>
 <div class="grid2" style="margin-top:14px"><div class="card"><div class="section-head"><h3>مطالعه روزانه</h3><small>ساعت</small></div><div class="chart analytics-daily-chart" role="img" aria-label="نمودار ساعات مطالعه روزانه در ۳۰ روز اخیر">${visibleDaily.map(x=>{const mins=Math.max(0,Number(x.mins)||0),hours=mins/60,height=mins?Math.max(4,(mins/chartMax)*112):2;return `<div class="barcol" title="${dateFa(x.key)} · ${minutesLabel(mins)}"><span class="barvalue">${mins?fa(Math.round(hours*10)/10):""}</span><div class="bar" style="height:${height.toFixed(1)}px"></div><span class="barlabel">${fa(Number(x.key.slice(-2)))}</span></div>`;}).join("")}</div></div>
 <div class="card"><div class="section-head"><h3>مطالعه به تفکیک درس</h3></div>${grouped.length?`<div class="list">${grouped.map(x=>`<div><div class="item-title">${esc(x.sub.name)} <span class="muted">${minutesLabel(x.mins)}</span></div><div class="progress"><i style="width:${total?x.mins/total*100:0}%;background:${x.sub.color||"var(--accent)"}"></i></div><div class="muted">${activityTypes.map(t=>`${t}: ${fa(filtered.filter(s=>s.subjectId===x.sub.id&&s.activity===t).reduce((a,s)=>a+s.duration,0))}د`).join(" · ")}</div></div>`).join("")}</div>`:empty("هنوز داده‌ای برای تحلیل وجود ندارد.")}</div></div>
 <div class="grid2" style="margin-top:14px"><div class="card"><h3>نوع فعالیت مطالعاتی</h3>${activityTypes.map(t=>{const n=filtered.filter(s=>s.activity===t).reduce((a,s)=>a+s.duration,0);return `<div style="margin:12px 0"><div class="item-title">${t} · ${minutesLabel(n)}</div><div class="progress"><i style="width:${total?n/total*100:0}%"></i></div></div>`}).join("")}</div><div class="card"><h3>عملکرد آزمون به تفکیک درس</h3>${examAvgBySubject.length?examAvgBySubject.map(x=>{const a=x.arr.reduce((v,e)=>v+(Number.isFinite(e.percent)?e.percent:(e.score/e.outOf*100)),0)/x.arr.length;return `<div style="margin:12px 0"><div class="item-title">${esc(x.s.name)} · ${fa(Math.round(a))}٪</div><div class="progress"><i style="width:${a}%"></i></div></div>`}).join(""):empty("نتیجه آزمونی ثبت نشده است.")}</div></div>`;
}
function isoFrom(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
async function renderExams(){
 const [exams,subjects]=await Promise.all([all("exams"),all("subjects")]);
 const groups=new Map();
 for(const e of exams){const key=`${e.date}|${e.title}`;if(!groups.has(key))groups.set(key,{title:e.title,date:e.date,rows:[]});groups.get(key).rows.push(e);}
 const ordered=[...groups.values()].sort((a,b)=>a.date.localeCompare(b.date));
 const pct=e=>Number.isFinite(e.percent)?e.percent:(e.outOf?e.score/e.outOf*100:0);
 const last=ordered.at(-1),bySubject=subjects.map(sub=>({sub,rows:ordered.map(g=>({group:g,result:g.rows.find(r=>r.subjectId===sub.id)})).filter(x=>x.result)})).filter(x=>x.rows.length);
 const mean=exams.length?exams.reduce((a,e)=>a+pct(e),0)/exams.length:0;
 return `${intro("آزمون‌های تستی","برای هر درس فقط درصد کسب‌شده در هر آزمون را ثبت کن. نتایج و روند هر درس جداگانه نمایش داده می‌شود.")}
 <div class="grid2"><section class="card"><h3>ثبت نتیجه درس در آزمون تستی</h3><form id="examForm">
 <div class="field"><label>نام آزمون (برای اتصال درس‌ها یکسان وارد شود)</label><input name="title" required placeholder="مثلاً آزمون جامع آذر"></div>
 <div class="field"><label>تاریخ آزمون</label><input name="date" type="date" value="${isoToday()}" required></div>
 <div class="field"><label>درس</label>${subjects.length?subjectSelect(subjects):'<p class="muted">ابتدا در تنظیمات درس اضافه کن.</p>'}</div>
 <div class="field"><label>درصد این درس</label><input name="percent" type="number" min="0" max="100" step="0.1" required placeholder="مثلاً ۶۷٫۵"></div><p class="muted">درصد را مستقیماً وارد کن؛ نیازی به ثبت تعداد پاسخ‌های درست، غلط یا نزده نیست.</p>
 <button class="btn primary" ${subjects.length?"":"disabled"}>ثبت نتیجه این درس</button></form></section>
 <section class="card"><h3>خلاصه عملکرد</h3><div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="stat"><small>تعداد نتایج درسی</small><b>${fa(exams.length)}</b></div><div class="stat"><small>میانگین درصدها</small><b>${fa(Math.round(mean))}٪</b></div></div><h3 style="margin-top:20px">آخرین آزمون</h3>${last?`<b>${esc(last.title)}</b><div class="muted">${dateFa(last.date)}</div><div class="list" style="margin-top:10px">${last.rows.map(e=>`<div class="item"><span>${esc(e.subjectName)}</span><b>${fa(pct(e).toFixed(1))}٪</b></div>`).join("")}</div>`:empty("هنوز آزمونی ثبت نشده است.")}</section></div>
 <div class="section-head"><h3>روند درصد هر درس در آزمون‌ها</h3></div><div class="grid2">${bySubject.length?bySubject.map(x=>`<section class="card"><h3>${esc(x.sub.name)}</h3><div class="chart">${x.rows.map(r=>`<div class="barcol"><span class="barvalue">${fa(pct(r.result).toFixed(0))}٪</span><div class="bar" style="height:${Math.max(3,Math.max(0,pct(r.result))/100*115)}px"></div><span class="barlabel">${esc(r.group.title.slice(0,9))}</span></div>`).join("")}</div><div class="muted">${x.rows.map(r=>`${dateFa(r.group.date)}: ${fa(pct(r.result).toFixed(1))}٪`).join(" · ")}</div></section>`).join(""):empty("برای نمایش روند، نتیجه چند آزمون را ثبت کن.")}</div>
 <div class="section-head"><h3>سابقه آزمون‌ها</h3></div><div class="card">${ordered.length?`<div class="list">${[...ordered].reverse().map(g=>`<div class="item"><div class="item-main"><b>${esc(g.title)}</b><div class="muted">${dateFa(g.date)} · ${fa(g.rows.length)} درس</div><div class="muted">${g.rows.map(e=>`${esc(e.subjectName)}: ${fa(pct(e).toFixed(1))}٪`).join(" | ")}</div></div><div class="item-actions">${g.rows.map(e=>`<button class="btn danger" data-action="delete-exam" data-id="${e.id}">حذف ${esc(e.subjectName)}</button>`).join("")}</div></div>`).join("")}</div>`:empty("هنوز نتیجه‌ای ثبت نشده است.")}</div>`;
}
async function renderSettings(){
 const [p,subjects,active]=await Promise.all([prefs(),all("subjects"),get("settings","activeTimer")]);
 return `${intro("تنظیمات","شخصی‌سازی IVI، مدیریت درس‌ها و نگهداری اطلاعات.")}
 <section class="card date-override-card"><h3>تاریخ امروز</h3><p class="muted">اگر تاریخ دستگاه درست نیست، تاریخ موردنظرت را ثبت کن تا محاسبات و برنامه‌ریزی IVI از همان تاریخ ادامه پیدا کند.</p><div class="field"><label>تاریخ امروز</label><input id="dateOverrideInput" type="date" value="${dateOverride||isoToday()}"></div><div class="btnrow"><button class="btn primary" data-action="save-date-override">ثبت تاریخ امروز</button><button class="btn" data-action="reset-date-override" ${dateOverride?"":"disabled"}>بازگشت به تاریخ دستگاه</button></div><p class="muted">${dateOverride?`تاریخ مبنا: ${dateFa(dateOverride)} (دستی)`:"در حال استفاده از تاریخ دستگاه."}</p></section>
 <div class="grid2"><section class="card"><h3>ظاهر برنامه</h3><div class="field"><label>حالت نمایش</label><select id="themeSelect"><option value="dark" ${p.theme==="dark"?"selected":""}>شب</option><option value="light" ${p.theme==="light"?"selected":""}>روز</option></select></div><div class="field"><label>هدف پیش‌فرض مطالعه روزانه (ساعت)</label><input id="goalInput" type="number" min="0.25" max="24" step="0.25" value="${(p.goal/60).toFixed(2)}"></div><button class="btn primary" data-action="save-prefs">ذخیره تنظیمات</button><p class="muted">وضعیت تایمر: ${active?.value?"فعال":"متوقف"}</p></section>
 <section class="card"><h3>افزودن درس</h3><form id="subjectForm"><div class="field"><label>نام درس</label><input name="name" required maxlength="50" placeholder="مثلاً ریاضی"></div><div class="field"><label>رنگ درس</label><input name="color" type="color" value="#55bfd1"></div><button class="btn primary">افزودن درس</button></form></section></div>
 <div class="section-head"><h3>درس‌های من</h3><small>${fa(subjects.length)} درس</small></div><div class="card">${subjects.length?`<div class="list">${subjects.map(s=>`<div class="item"><div class="item-main"><b><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${s.color||"#55bfd1"};margin-left:7px"></i>${esc(s.name)}</b></div><div class="item-actions"><input type="color" value="${s.color||"#55bfd1"}" data-color-id="${s.id}" title="تغییر رنگ"><button class="btn danger" data-action="delete-subject" data-id="${s.id}">حذف</button></div></div>`).join("")}</div>`:empty("هنوز درسی اضافه نکرده‌ای.")}</div>
 <div class="section-head"><h3>پشتیبان‌گیری و بازیابی</h3></div><div class="card"><p class="muted">از تمام درس‌ها، جلسات، تقویم، یادداشت‌ها، آزمون‌ها و تنظیمات یک فایل پشتیبان تهیه کن.</p><div class="btnrow"><button class="btn primary" data-action="backup">دریافت نسخه پشتیبان</button><label class="btn" for="restoreFile">بازیابی نسخه پشتیبان</label><input id="restoreFile" type="file" accept=".json,application/json" hidden></div></div>
 <div class="section-head"><h3>درباره IVI</h3></div><div class="card"><b>IVI · نسخه ۳.۰.۳</b><p class="muted">برنامه‌ریز مطالعه و مدیریت روزانه · توسعه‌دهنده: Mahdi Rahimi</p><a class="about-github-link" href="https://github.com/ivise47/ivi" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">⌘</span> مشاهده پروژه IVI در GitHub</a></div>`;
}

const titles={home:"خانه",calendar:"تقویم",analytics:"چشم‌انداز",exams:"آزمون‌ها",settings:"تنظیمات"};
async function render(){
 clearInterval(timerTick);await applyTheme();
 $("#pageTitle").textContent=titles[page];$("#todayLabel").textContent=new Intl.DateTimeFormat("fa-IR",{weekday:"long",year:"numeric",month:"long",day:"numeric"}).format(localDate(isoToday()));
 document.querySelectorAll("[data-page]").forEach(b=>{const active=b.dataset.page===page;b.classList.toggle("active",active);b.setAttribute("aria-current",active?"page":"false");});
 const content=$("#appContent");content.classList.remove("page-enter");
 content.innerHTML=page==="home"?await renderHome():page==="calendar"?await renderCalendar():page==="analytics"?await renderAnalytics():page==="exams"?await renderExams():await renderSettings();
 void content.offsetWidth;content.classList.add("page-enter");
 enhanceSelects();
 if(page==="home"){
  const bindType=(id,subjectId,activityId)=>{const typ=$(id);if(!typ)return;const update=()=>{const study=typ.value==="study";$(subjectId).style.display=study?"grid":"none";$(activityId).style.display=study?"grid":"none";};typ.addEventListener("change",update);update();};
  bindType("#timerType","#timerSubjectWrap","#timerKindWrap");bindType("#manualType","#manualSubjectWrap","#manualActivityWrap");startTimerDisplay();
 }
 if(page==="settings"){$("#themeSelect")?.addEventListener("change",async e=>{await put("settings",{id:"theme",value:e.target.value});await applyTheme();});$("#restoreFile")?.addEventListener("change",restoreBackup);document.querySelectorAll("[data-color-id]").forEach(i=>i.addEventListener("change",async()=>{const s=await get("subjects",i.dataset.colorId);s.color=i.value;await put("subjects",s);toast("رنگ درس تغییر کرد.");}));}
 if(page==="analytics")$("#analyticsPeriod")?.addEventListener("change",async e=>{await put("settings",{id:"analyticsPeriod",value:e.target.value});render();});
}
function startTimerDisplay(){timerTick=setInterval(async()=>{const a=await get("settings","activeTimer"),el=$("#timerDisplay");if(!a?.value||!el)return;const n=Math.floor((Date.now()-a.value.startedAt)/1000);el.textContent=[Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(x=>String(x).padStart(2,"0")).join(":");},1000);}
async function navigate(p){page=p;await render();window.scrollTo({top:0,behavior:"smooth"});}
document.addEventListener("click",async e=>{
 const mode=e.target.closest("[data-activity-mode]");if(mode){const selected=mode.dataset.activityMode;document.querySelectorAll("[data-activity-mode]").forEach(b=>{const on=b===mode;b.classList.toggle("active",on);b.setAttribute("aria-pressed",String(on));});document.querySelectorAll("[data-activity-panel]").forEach(panel=>{const on=panel.dataset.activityPanel===selected;panel.hidden=!on;panel.classList.toggle("active",on);});return;}
 const nav=e.target.closest("[data-page]");if(nav){e.preventDefault();navigate(nav.dataset.page);return;}
 const go=e.target.closest("[data-go]");if(go){navigate(go.dataset.go);return;}
 const day=e.target.closest("[data-date]");if(day){selectedDate=day.dataset.date;monthCursor=localDate(selectedDate);render();return;}
 const b=e.target.closest("[data-action]");if(!b)return;const a=b.dataset.action,id=b.dataset.id;
 if(a==="toggle-home-tasks"||a==="toggle-home-note"){const panel=$(a==="toggle-home-tasks"?"#homeTasksPanel":"#homeNotePanel"),open=panel.hidden;panel.hidden=!open;b.setAttribute("aria-expanded",String(open));return;}
 if(a==="toggle-panel"){const panel=document.getElementById(b.dataset.target);if(panel){const open=panel.hidden;panel.hidden=!open;b.setAttribute("aria-expanded",String(open));}return;}
 if(a==="toggle-calendar-view"){calendarExpanded=!calendarExpanded;render();return;}
 if(a==="month-prev"||a==="month-next"){
  const delta=a==="month-prev"?-1:1;
  if(calendarExpanded){monthCursor.setDate(1);monthCursor.setMonth(monthCursor.getMonth()+delta);const nextMonth=persianMonthDates(monthCursor).dates; if(nextMonth.length)selectedDate=nextMonth[0].date;}
  else{const d=localDate(selectedDate);d.setDate(d.getDate()+delta*7);selectedDate=isoFrom(d);monthCursor=localDate(selectedDate);}
  render();return;
 }
 if(a==="toggle-task"){const t=await get("tasks",id);t.done=!t.done;await put("tasks",t);render();return;}
 if(a==="defer-task"){const t=await get("tasks",id);if(!t||t.done)return;const d=localDate(t.date);d.setDate(d.getDate()+1);t.date=isoFrom(d);t.deferredCount=(t.deferredCount||0)+1;t.updatedAt=Date.now();await put("tasks",t);toast("کار به روز بعد منتقل شد.");render();return;}
 if(a==="clear-date-goal"){await remove("goals",selectedDate);toast("هدف پیش‌فرض برای این روز اعمال شد.");render();return;}
 if(a==="delete-task"||a==="delete-exam"||a==="delete-subject"){if(!await dialog("این مورد حذف شود؟",{title:"تأیید حذف",confirm:true,accept:"حذف"}))return;await remove(a==="delete-task"?"tasks":a==="delete-exam"?"exams":"subjects",id);toast("حذف شد.");render();return;}
 if(a==="stop-timer"){const rec=await get("settings","activeTimer");if(!rec?.value)return;const v=rec.value,ended=Date.now(),mins=Math.max(1,Math.round((ended-v.startedAt)/60000));await put("sessions",{id:uid(),type:v.type,status:"completed",date:v.date,startedAt:v.startedAt,endedAt:ended,duration:mins,subjectId:v.subjectId,subjectName:v.subjectName,activity:v.activity,topic:v.topic,label:v.label});await remove("settings","activeTimer");toast("فعالیت ثبت شد.");render();return;}
 if(a==="cancel-timer"){if(await dialog("تایمر لغو شود؟",{title:"لغو تایمر",confirm:true,accept:"لغو تایمر"})){await remove("settings","activeTimer");render();}return;}
 if(a==="close-day"){const ss=await sessionsFor(isoToday()),ts=await taskFor(isoToday()),study=ss.filter(x=>x.type==="study").reduce((a,x)=>a+x.duration,0),rest=ss.filter(x=>x.type==="rest").reduce((a,x)=>a+x.duration,0);await put("dayClosures",{id:isoToday(),study,rest,completed:ts.filter(t=>t.done).length,total:ts.length,closedAt:Date.now()});await dialog(`مطالعه: ${minutesLabel(study)}\nاستراحت: ${minutesLabel(rest)}\nکارهای انجام‌شده: ${ts.filter(t=>t.done).length} از ${ts.length}`,{title:"گزارش امروز"});return;}
 if(a==="save-prefs"){const hours=Number($("#goalInput").value),goal=Math.round(hours*60);if(!Number.isFinite(hours)||hours<0.25||hours>24){toast("هدف باید بین ۱۵ دقیقه تا ۲۴ ساعت باشد.");return;}await put("settings",{id:"dailyGoal",value:goal});await put("settings",{id:"theme",value:$("#themeSelect").value});await applyTheme();toast("تنظیمات ذخیره شد.");render();return;}
 if(a==="save-date-override"){
  const value=$("#dateOverrideInput")?.value||"",d=value?localDate(value):null;
  if(!d||Number.isNaN(d.getTime())||isoFrom(d)!==value){toast("یک تاریخ معتبر انتخاب کن.");return;}
  dateOverride=value;await put("settings",{id:"dateOverride",value});selectedDate=value;monthCursor=localDate(value);toast("تاریخ مبنا ذخیره شد.");render();return;
 }
 if(a==="reset-date-override"){await remove("settings","dateOverride");dateOverride=null;selectedDate=isoToday();monthCursor=localDate(selectedDate);toast("تاریخ دستگاه دوباره مبنا قرار گرفت.");render();return;}
 if(a==="backup"){
  const button=b;button.disabled=true;
  try{
   const data=await exportAll();
   const json=JSON.stringify(data,null,2);
   const fileName=`ivi-backup-${isoToday()}.json`;
   const nativeDownload=window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.Plugins?.IVIDownload;
   if(nativeDownload?.saveToDownloads){
    const bytes=new TextEncoder().encode(json);let binary="";
    for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    const base64=btoa(binary);
    await nativeDownload.saveToDownloads({fileName,mimeType:"application/json",data:base64});
   }else{
    const blob=new Blob([json],{type:"application/json;charset=utf-8"});
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download=fileName;link.style.display="none";document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
   }
   toast("فایل پشتیبان در پوشه دانلود شما ذخیره شد");
  }catch(error){console.error("IVI backup failed",error);toast(error?.message?`ذخیره پشتیبان ناموفق بود: ${error.message}`:"ذخیره فایل پشتیبان انجام نشد.");}
  finally{button.disabled=false;}
  return;
 }
});
document.addEventListener("submit",async e=>{
 const f=e.target;if(!["timerStartForm","manualForm","taskForm","noteForm","todayNoteForm","subjectForm","examForm","dateGoalForm"].includes(f.id))return;e.preventDefault();const d=new FormData(f);
 if(f.id==="dateGoalForm"){const raw=String(d.get("hours")||"").trim();if(!raw){await remove("goals",selectedDate);}else{const mins=Math.round(Number(raw)*60);if(!Number.isFinite(mins)||mins<15||mins>1440){toast("هدف روز باید بین ۱۵ دقیقه تا ۲۴ ساعت باشد.");return;}await put("goals",{id:selectedDate,minutes:mins});}toast("هدف این روز ذخیره شد.");render();return;}
 if(f.id==="timerStartForm"){const type=d.get("type"),subs=await all("subjects"),s=subs.find(x=>x.id===d.get("subjectId"));if(type==="study"&&!s){toast("ابتدا یک درس اضافه کن.");return;}await put("settings",{id:"activeTimer",value:{type,startedAt:Date.now(),date:isoToday(),subjectId:s?.id||"",subjectName:s?.name||"",activity:d.get("activity"),topic:d.get("topic")}});toast("تایمر شروع شد.");render();return;}
 if(f.id==="manualForm"){const type=d.get("type"),mins=Number(d.get("duration")),subs=await all("subjects"),s=subs.find(x=>x.id===d.get("subjectId"));if(!mins||mins<1||mins>1440||(type==="study"&&!s)){toast("اطلاعات فعالیت را بررسی کن.");return;}const date=isoToday(),time=d.get("time"),now=new Date(),start=time?new Date(`${date}T${time}`).getTime():Date.now()-mins*60000;await put("sessions",{id:uid(),type,status:"completed",date,startedAt:start,endedAt:start+mins*60000,duration:mins,subjectId:s?.id||"",subjectName:s?.name||"",activity:type==="study"?d.get("activity"):"استراحت",topic:d.get("note"),label:d.get("note")||"استراحت"});toast("فعالیت دستی ثبت شد.");render();return;}
 if(f.id==="taskForm"){await put("tasks",{id:uid(),title:d.get("title").trim(),date:d.get("date"),time:d.get("time"),endTime:d.get("endTime"),category:d.get("category"),priority:d.get("priority"),reminder:d.get("reminder"),note:d.get("note"),done:false,createdAt:Date.now()});toast("کار به تقویم اضافه شد.");render();return;}
 if(f.id==="noteForm"||f.id==="todayNoteForm"){const date=f.id==="noteForm"?selectedDate:isoToday();await put("notes",{id:date,text:d.get("text")||"",updatedAt:Date.now()});toast("یادداشت ذخیره شد.");render();return;}
 if(f.id==="subjectForm"){const name=d.get("name").trim(),subs=await all("subjects");if(subs.some(s=>s.name.toLowerCase()===name.toLowerCase())){toast("این درس قبلاً وجود دارد.");return;}await put("subjects",{id:uid(),name,color:d.get("color")||"#55bfd1",createdAt:Date.now()});toast("درس اضافه شد.");render();return;}
 if(f.id==="examForm"){const sub=(await all("subjects")).find(s=>s.id===d.get("subjectId")),percent=Number(d.get("percent"));if(!sub||!Number.isFinite(percent)||percent<0||percent>100){toast("درصد باید عددی بین صفر تا ۱۰۰ باشد.");return;}await put("exams",{id:uid(),title:d.get("title").trim(),date:d.get("date"),subjectId:sub.id,subjectName:sub.name,percent,createdAt:Date.now()});toast("درصد این درس ثبت شد.");render();return;}
});
async function restoreBackup(e){const file=e.target.files?.[0];if(!file)return;if(!await dialog("اطلاعات فعلی با فایل پشتیبان جایگزین شود؟",{title:"بازیابی پشتیبان",confirm:true,accept:"بازیابی"})){e.target.value="";return;}try{await importAll(JSON.parse(await file.text()));const saved=await get("settings","dateOverride");dateOverride=saved?.value||null;selectedDate=isoToday();monthCursor=localDate(selectedDate);toast("بازیابی انجام شد.");await render();}catch(err){toast(err.message||"فایل معتبر نیست.");}e.target.value="";}
const savedDateOverride=await get("settings","dateOverride");dateOverride=savedDateOverride?.value||null;selectedDate=isoToday();monthCursor=localDate(selectedDate);
await render();
document.documentElement.classList.add("app-ready");
const inAppSplash=document.getElementById("iviSplash");
if(inAppSplash){inAppSplash.classList.add("is-hiding");inAppSplash.addEventListener("transitionend",()=>inAppSplash.remove(),{once:true});}
try{const splash=window.Capacitor?.Plugins?.SplashScreen;if(splash?.hide)await splash.hide();}catch(error){console.warn("Native splash handoff completed by its configured timeout.",error);}
if("serviceWorker"in navigator&&location.protocol!=="file:"&&!window.Capacitor?.isNativePlatform?.())window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(console.warn));
