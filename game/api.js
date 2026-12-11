// api.js — 深夜晚自習：教室怨靈 獨立站共用後端呼叫層
// 架構：靜態站（GitHub Pages）→ fetch → Apps Script exec URL（JSON API）→ Google Sheet
//
// 關鍵設計（CORS）：
// 1. POST 一律用 Content-Type: text/plain 送 JSON 字串，讓請求保持「simple request」，
//    瀏覽器不會先發 OPTIONS preflight。Apps Script 沒有 doOptions，preflight 一定失敗，
//    所以絕對不要用 application/json。
// 2. 後端必須先貼上 Code.gs.api-patch.md 的 doPost / doGet 分支並重新部署，
//    部署存取權限維持「所有人」（Anyone），否則跨網域讀不到回應。
// 3. 唯讀呼叫若 POST 失敗，會自動改走 GET ?api=1&fn=...&data=... 備援；
//    寫入呼叫（登入、註冊、存檔…）不走 GET，避免密碼與 token 出現在網址列。
(function (global) {
  'use strict';

  var API_URL = 'https://script.google.com/macros/s/AKfycbx69UJPKXJJhiTeOZaaF2K4dlGu1inNB_4SBQkcxStYCkhgf9Rde1eTKjcsUIe5WVxb/exec';

  // 唯讀函式（GET 備援白名單）
  var READ_ONLY = ['validateSession', 'getLeaderboard', 'getGameConfig', 'getMyHistory', 'getAppUrl'];

  function postJson(fn, data) {
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fn, data: data || {} })
    }).then(function (resp) {
      if (!resp.ok) throw new Error('後端回應 HTTP ' + resp.status);
      return resp.json();
    });
  }

  function getJson(fn, data) {
    var url = API_URL + '?api=1&fn=' + encodeURIComponent(fn) +
      '&data=' + encodeURIComponent(JSON.stringify(data || {}));
    return fetch(url).then(function (resp) {
      if (!resp.ok) throw new Error('後端回應 HTTP ' + resp.status);
      return resp.json();
    });
  }

  // 回傳 Promise；後端回 {ok:false, error} 時轉成 Error 拋出
  function call(fn, data) {
    return postJson(fn, data).catch(function (err) {
      if (READ_ONLY.indexOf(fn) >= 0) return getJson(fn, data);
      throw err;
    }).then(function (res) {
      if (res && res.ok === false) {
        var e = new Error(res.error || '操作失敗');
        e.code = 'API_ERROR';
        throw e;
      }
      return res;
    });
  }

  // 相容舊版 callback 簽名：run(fnName, payload, onOk, onErr)
  // index.html 的 run() 與 game.html 的 gsRun() 都直接轉呼叫這個。
  function run(fnName, payload, onOk, onErr) {
    call(fnName, payload).then(function (res) {
      if (onOk) onOk(res);
    }).catch(function (err) {
      if (onErr) onErr({ message: (err && err.message) || String(err) });
      else if (typeof console !== 'undefined' && console.error) console.error('[api]', fnName, err);
    });
  }

  global.Api = { API_URL: API_URL, call: call, run: run };
})(window);
