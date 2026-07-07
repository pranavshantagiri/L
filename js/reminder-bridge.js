/* Build reminder snapshot for Rust background scheduler (Tauri desktop). */
function buildReminderSnapshot() {
  if (typeof Store === "undefined") return { notifications: false, reminders: [] };
  const s = Store.get();
  const st = s.settings || {};
  if (!st.notifications) return { notifications: false, reminders: [] };

  const today = todayStr();
  const d = new Date();
  const items = [];

  (Store.remindersDueOn(today) || []).forEach((r) => {
    if (Store.reminderDone(r.id)) return;
    items.push({
      id: r.id,
      text: r.text,
      time: r.time || "",
      kind: r.kind || "once",
      date: r.date || "",
      weekday: r.weekday != null ? +r.weekday : null,
      dom: r.dom != null ? +r.dom : null,
    });
  });

  const photo = Store.progressPhotoStatus && Store.progressPhotoStatus();
  if (photo && photo.due && !photo.thisWeekDone) {
    items.push({ id: "ritual-photo", text: "Friday progress photo — take it now", time: "18:00", kind: "ritual" });
  }
  if (d.getDay() === 6) {
    items.push({ id: "ritual-flute", text: "Record flute practice this week", time: "19:00", kind: "ritual" });
  }
  if (d.getDay() === 0) {
    const opp = Store.opportunityAppliedThisWeek();
    if (opp && !opp.ok) {
      items.push({ id: "ritual-opp", text: "Sunday opportunity hunt — apply or participate", time: "10:00", kind: "ritual" });
    }
    items.push({ id: "ritual-review", text: "Weekly review — capture, review, plan", time: "20:00", kind: "ritual" });
  }

  (Store.subscriptionsDueSoon(3) || []).forEach((sub) => {
    items.push({
      id: "sub-" + sub.id,
      text: "Subscription due: " + sub.name,
      time: "09:00",
      kind: "once",
      date: sub.nextDue || today,
    });
  });

  return { notifications: true, reminders: items };
}

function syncReminderSnapshotToDesktop() {
  if (typeof Desktop === "undefined" || !Desktop.isDesktop()) return Promise.resolve();
  try {
    return Desktop.syncReminders(buildReminderSnapshot());
  } catch (_) {
    return Promise.resolve();
  }
}
