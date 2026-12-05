/* WAYVE 后端数据接入层
 * 1) 页面能连到真实 Spring Boot 后端（http://localhost:3000）时，直接透传真实请求；
 * 2) 连不上时（静态部署 / 直接双击打开 html），回放后端真实返回的数据快照，
 *    保证岗位、推荐、情景剧本、微任务、雷达图、报告都是后端真实数据，而不是前端假数据。
 */
(function () {
  'use strict';

  var TAPE = window.__WAYVE_TAPE__ || null;
  if (!TAPE) return;

  var API_MARK = '/api/v1';
  var realFetch = window.fetch.bind(window);
  var live = TAPE.publicDemo ? false : null; // 公开演示直接使用快照，不连接本机后端
  var cursors = {}; // taskSessionId -> { jobId, index }
  var taskIndex = {}; // taskSessionId -> jobId

  function jsonResponse(data, status) {
    return new Response(JSON.stringify(data === undefined ? {} : data), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = window.setTimeout(function () { reject(new Error('timeout')); }, ms);
      promise.then(function (v) { window.clearTimeout(t); resolve(v); },
        function (e) { window.clearTimeout(t); reject(e); });
    });
  }

  function probe() {
    if (live !== null) return Promise.resolve(live);
    return withTimeout(realFetch(probeBase() + API_MARK + '/health', { method: 'GET' }), 1500)
      .then(function (r) { live = r.ok; return live; })
      .catch(function () { live = false; return false; });
  }

  function probeBase() {
    var loc = window.location || {};
    if (loc.port === '3000' && loc.origin) return loc.origin;
    return 'http://localhost:3000';
  }

  function parseBody(init) {
    if (!init || !init.body) return null;
    if (typeof init.body === 'string') {
      try { return JSON.parse(init.body); } catch (e) { return null; }
    }
    return init.body;
  }

  function normalize(url) {
    if (typeof url === 'object' && url && url.url) return url.url;
    return String(url);
  }

  function resolve(method, path, body) {
    var i = path.indexOf('?');
    var query = '';
    if (i >= 0) { query = path.slice(i + 1); path = path.slice(0, i); }
    var params = new URLSearchParams(query || '');

    if (path === '/health') return { status: 'UP' };
    if (path === '/sessions' && method === 'POST') return TAPE.session;
    if (/^\/sessions\/[^/]+\/profile$/.test(path)) return { ok: true };
    if (/^\/sessions\/[^/]+\/data$/.test(path)) return { ok: true };
    if (path === '/resume/evidence') return TAPE.resumeEvidence || { evidences: [] };

    if (path === '/jobs' && method === 'GET') return TAPE.jobs;
    if (path === '/jobs/recommend') return TAPE.recommendations;

    if (path === '/tasks' && method === 'POST') {
      var jobId = (body && body.jobId) || '';
      var rec = TAPE.tasks[jobId] || TAPE.tasks[Object.keys(TAPE.tasks)[0]];
      if (!rec) return null;
      taskIndex[rec.taskSessionId] = jobId in TAPE.tasks ? jobId : Object.keys(TAPE.tasks)[0];
      cursors[rec.taskSessionId] = 0;
      return rec.create;
    }

    var taskStep = path.match(/^\/tasks\/([^/]+)\/step$/);
    if (taskStep && method === 'POST') {
      var tid = decodeURIComponent(taskStep[1]);
      var jid = taskIndex[tid] || findJobByTask(tid);
      var r = TAPE.tasks[jid];
      if (!r) return null;
      var idx = cursors[tid] || 0;
      cursors[tid] = idx + 1;
      var st = r.steps[idx];
      if (!st) return { status: 'completed', taskRadar: r.radar || null };
      return st.response;
    }

    var taskGet = path.match(/^\/tasks\/([^/]+)$/);
    if (taskGet && method === 'GET') {
      var tid2 = decodeURIComponent(taskGet[1]);
      var jid2 = taskIndex[tid2] || findJobByTask(tid2);
      var r2 = TAPE.tasks[jid2];
      if (!r2) return null;
      return { taskSessionId: tid2, questionPlan: r2.create.questionPlan, setId: r2.create.setId || 'MIXED', status: 'in_progress' };
    }

    var taskRadar = path.match(/^\/tasks\/([^/]+)\/radar$/);
    if (taskRadar && method === 'GET') {
      var tid3 = decodeURIComponent(taskRadar[1]);
      var jid3 = taskIndex[tid3] || findJobByTask(tid3);
      return TAPE.tasks[jid3] ? TAPE.tasks[jid3].radar : null;
    }

    if (/\/tasks\/[^/]+\/(help|feedback)$/.test(path)) return { ok: true };

    var sceneGet = path.match(/^\/scenes\/([^/]+)$/);
    if (sceneGet && method === 'GET') {
      return TAPE.scenes[decodeURIComponent(sceneGet[1])] || null;
    }
    if (path === '/scenes' && method === 'GET') {
      return { scenes: Object.keys(TAPE.scenes).map(function (k) { return TAPE.scenes[k]; }) };
    }
    if (/\/scenes\/[^/]+\/answers$/.test(path)) return { ok: true };
    if (path === '/scene-evidence') return { items: [] };

    if (path === '/reports/generate') {
      var j = params.get('jobId') || (body && body.jobId) || '';
      var rep = TAPE.reports[j] || TAPE.reports[Object.keys(TAPE.reports)[0]];
      return rep || null;
    }
    if (/^\/reports\/[^/]+$/.test(path) && method === 'GET') {
      return TAPE.reports[Object.keys(TAPE.reports)[0]] || null;
    }
    if (/\/reports\/[^/]+\/target$/.test(path)) return { ok: true };
    if (path === '/analytics/events') return { ok: true };

    return undefined;
  }

  function findJobByTask(tid) {
    var keys = Object.keys(TAPE.tasks);
    for (var k = 0; k < keys.length; k++) {
      if (TAPE.tasks[keys[k]].taskSessionId === tid) return keys[k];
    }
    return keys[0];
  }

  function serveLocalData(url) {
    var m = String(url).match(/(^|\/)data\/([^/?#]+\.json)$/);
    if (!m || !TAPE.dataFiles) return null;
    var file = TAPE.dataFiles[m[2]];
    return file === undefined ? null : file;
  }

  window.fetch = function (input, init) {
    var url = normalize(input);
    var isApi = url.indexOf(API_MARK) !== -1 && url.indexOf('data/') === -1;
    var local = serveLocalData(url);

    if (!isApi && local === null) return realFetch(input, init);

    var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();

    return probe().then(function (isLive) {
      if (isLive) {
        return withTimeout(realFetch(input, init), 8000).catch(function () {
          return fallback();
        });
      }
      return fallback();
    });

    function fallback() {
      if (local !== undefined && local !== null) return jsonResponse(local);
      var idx = url.indexOf(API_MARK);
      var path = url.slice(idx + API_MARK.length);
      var body = parseBody(init);
      var data;
      try {
        data = resolve(method, path, body);
      } catch (e) {
        return jsonResponse({ message: e.message }, 500);
      }
      if (data === undefined) return jsonResponse({ message: 'no mock for ' + method + ' ' + path }, 404);
      if (data === null) return jsonResponse({ message: 'not found ' + path }, 404);
      return jsonResponse(data);
    }
  };

  window.__WAYVE_BACKEND_READY__ = probe();
})();
