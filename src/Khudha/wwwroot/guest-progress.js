window.KhudhaGuestProgress = (() => {
  const key = 'khudha.guest.progress.v1';
  function records() {
    try { return JSON.parse(sessionStorage.getItem(key)) || {}; }
    catch { return {}; }
  }

  function remember(snapshot) {
    const session = snapshot?.session;
    if (!session || !snapshot.history?.length) return;
    const all = records();
    const previous = all[session.id];
    const tasks = [...snapshot.history].reverse().map(entry => {
      const saved = previous?.tasks.find(task => task.id === entry.id);
      const current = entry.id === snapshot.currentTask?.id && snapshot.currentTask;
      const review = entry.id === snapshot.latestAttempt?.taskId && snapshot.latestAttempt.review;
      return {
        id: entry.id, title: entry.title, status: entry.status,
        goal: current?.content?.deliverable || saved?.goal || null,
        feedback: review?.strengths?.join(' ') || saved?.feedback || null
      };
    });
    all[session.id] = {
      id: session.id, stage: session.stage, major: session.major,
      fieldSlug: session.field?.slug || previous?.fieldSlug || null,
      linkedAt: previous?.linkedAt || new Date().toISOString(),
      name: snapshot.learningPlan?.experienceName || session.field?.name || session.major || 'التجربة',
      total: snapshot.progress.total, tasks
    };
    try { sessionStorage.setItem(key, JSON.stringify(all)); } catch {}
  }

  return {
    remember,
    has: id => Boolean(records()[id]),
    list: () => Object.values(records()).reverse(),
    clear() { try { sessionStorage.removeItem(key); } catch {} }
  };
})();
