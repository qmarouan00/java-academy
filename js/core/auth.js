/* ==========================================================================
   Academy Core — Authentification Email OTP (Supabase via backend Railway)
   La lecture des cours reste 100 % libre ; seule l'exécution cloud / LSP
   demande une vérification rapide par email (code à 6 chiffres, sans mot de passe).
   ========================================================================== */
(function (JA) {
  'use strict';

  const STORAGE_KEY = 'academy:auth:v1';
  const OTP_LEN = 6;
  let session = loadSession();
  let modalEl = null;
  let pendingResolver = null;
  let currentEmail = '';
  let resendTimer = null;

  function apiUrl(p) {
    return JA.env && typeof JA.env.apiUrl === 'function' ? JA.env.apiUrl(p) : p;
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = JSON.parse(raw || 'null');
      if (parsed && parsed.access_token && parsed.user && parsed.user.email) {
        return parsed;
      }
    } catch (_e) { /* ignore */ }
    return null;
  }

  function saveSession(next) {
    session = next || null;
    try {
      if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      else localStorage.removeItem(STORAGE_KEY);
    } catch (_e) { /* ignore */ }
    syncAccountUI();
    try {
      window.dispatchEvent(new CustomEvent('academy:auth-change', { detail: { user: getUser() } }));
    } catch (_e) { /* ignore */ }
  }

  function currentEmailScope() {
    const u = getUser();
    return u && u.email ? String(u.email).trim().toLowerCase() : '';
  }

  function scopedKey(baseKey) {
    const email = currentEmailScope();
    return email ? (baseKey + ':' + email) : baseKey;
  }

  function readScoped(storage, baseKey) {
    try {
      const k = scopedKey(baseKey);
      const val = storage.getItem(k);
      if (val != null) return val;
      // Fallback doux sur la clé invité lors de la toute première connexion
      if (k !== baseKey) return storage.getItem(baseKey);
      return null;
    } catch (_e) {
      return null;
    }
  }

  function writeScoped(storage, baseKey, value) {
    try {
      storage.setItem(scopedKey(baseKey), value);
    } catch (_e) { /* ignore */ }
  }

  function removeScoped(storage, baseKey) {
    try {
      storage.removeItem(scopedKey(baseKey));
    } catch (_e) { /* ignore */ }
  }

  function getAccessToken() {
    return (session && session.access_token) || '';
  }

  function getUser() {
    return (session && session.user) || null;
  }

  function isSignedIn() {
    return Boolean(getAccessToken());
  }

  async function refreshIfNeeded() {
    if (!session || !session.refresh_token) return getAccessToken();
    const now = Date.now();
    if (session.expires_at && session.expires_at - now > 120 * 1000) {
      return session.access_token;
    }
    try {
      const res = await fetch(apiUrl('/api/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: session.refresh_token })
      });
      if (!res.ok) {
        saveSession(null);
        return '';
      }
      const data = await res.json();
      if (data && data.access_token) {
        saveSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token || session.refresh_token,
          expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
          user: data.user || session.user
        });
        return session.access_token;
      }
    } catch (_e) { /* keep existing token if network blip */ }
    return getAccessToken();
  }

  function syncAccountUI() {
    const btn = document.getElementById('btn-auth-account');
    if (!btn) return;
    const label = btn.querySelector('span');
    const user = getUser();
    if (user && user.email) {
      if (label) label.textContent = 'Déconnexion';
      btn.title = 'Connecté : ' + user.email + ' (cliquer pour se déconnecter)';
    } else {
      if (label) label.textContent = 'Connexion';
      btn.title = 'Se connecter par email pour exécuter le code Java';
    }
  }

  function buildOtpSlotsHtml() {
    let html = '<div class="auth-otp-grid" id="auth-otp-grid" role="group" aria-label="Code de vérification à 6 chiffres">';
    for (let i = 0; i < OTP_LEN; i++) {
      html +=
        '<input class="auth-otp-cell" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" ' +
        'data-otp-index="' + i + '" aria-label="Chiffre ' + (i + 1) + ' sur ' + OTP_LEN + '" ' +
        (i === 0 ? 'autocomplete="one-time-code" ' : 'autocomplete="off" ') +
        'spellcheck="false" data-lpignore="true" data-1p-ignore="true">';
    }
    html += '</div>';
    return html;
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    const backdrop = document.createElement('div');
    backdrop.id = 'auth-modal';
    backdrop.className = 'auth-modal-backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'auth-modal-title');

    backdrop.innerHTML =
      '<div class="auth-modal">' +
        '<div class="auth-modal-head">' +
          '<h2 id="auth-modal-title" class="auth-modal-title">Connexion par email</h2>' +
          '<button type="button" class="icon-btn xs" id="auth-modal-close" aria-label="Fermer">' +
            '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
          '</button>' +
        '</div>' +
        '<p class="auth-modal-lead">La lecture du cours est 100 % libre. Nos ressources serveur étant limitées, cette vérification rapide par email nous aide à éviter le spam avant d’exécuter votre code Java.</p>' +
        '<form id="auth-step-email" class="auth-form">' +
          '<label class="auth-label" for="auth-email-input">Adresse email</label>' +
          '<input id="auth-email-input" class="auth-input" type="email" required autocomplete="email" placeholder="vous@exemple.com">' +
          '<div class="auth-actions">' +
            '<button id="auth-send-btn" class="auth-primary-btn" type="submit">Recevoir le code</button>' +
          '</div>' +
        '</form>' +
        '<form id="auth-step-code" class="auth-form" hidden>' +
          '<p class="auth-sent-note">Entrez le code à 6 chiffres envoyé à <strong id="auth-sent-email"></strong></p>' +
          buildOtpSlotsHtml() +
          '<div class="auth-actions auth-actions-code">' +
            '<button id="auth-verify-btn" class="auth-primary-btn auth-primary-full" type="submit">Vérifier et exécuter</button>' +
            '<div class="auth-secondary-row">' +
              '<button id="auth-resend-btn" class="auth-ghost-btn" type="button">Renvoyer</button>' +
              '<button id="auth-back-btn" class="auth-ghost-btn" type="button">Changer d’email</button>' +
            '</div>' +
          '</div>' +
        '</form>' +
        '<div id="auth-status" class="auth-status" role="status" aria-live="polite" hidden></div>' +
      '</div>';

    document.body.appendChild(backdrop);
    modalEl = backdrop;

    const closeBtn = backdrop.querySelector('#auth-modal-close');
    const stepEmail = backdrop.querySelector('#auth-step-email');
    const stepCode = backdrop.querySelector('#auth-step-code');
    const emailInput = backdrop.querySelector('#auth-email-input');
    const otpGrid = backdrop.querySelector('#auth-otp-grid');
    const otpCells = Array.from(backdrop.querySelectorAll('.auth-otp-cell'));
    const sentEmailEl = backdrop.querySelector('#auth-sent-email');
    const sendBtn = backdrop.querySelector('#auth-send-btn');
    const verifyBtn = backdrop.querySelector('#auth-verify-btn');
    const resendBtn = backdrop.querySelector('#auth-resend-btn');
    const backBtn = backdrop.querySelector('#auth-back-btn');
    const statusEl = backdrop.querySelector('#auth-status');

    let statusCountdownTimer = null;

    function formatDuration(sec) {
      const s = Math.max(0, Math.ceil(Number(sec) || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      if (m > 0) return m + ' min ' + String(r).padStart(2, '0') + ' s';
      return r + ' s';
    }

    function clearStatusCountdown() {
      if (statusCountdownTimer) {
        clearInterval(statusCountdownTimer);
        statusCountdownTimer = null;
      }
    }

    function setStatus(msg, isErr) {
      clearStatusCountdown();
      statusEl.hidden = !msg;
      statusEl.textContent = msg || '';
      statusEl.className = 'auth-status' + (isErr ? ' is-error' : ' is-success');
    }

    function setRetryCountdown(prefix, seconds) {
      clearStatusCountdown();
      let left = Math.max(1, Math.ceil(Number(seconds) || 0));
      statusEl.hidden = false;
      statusEl.className = 'auth-status is-error';
      function render() {
        if (left <= 0) {
          clearStatusCountdown();
          statusEl.className = 'auth-status is-success';
          statusEl.textContent = 'Vous pouvez réessayer maintenant.';
          return;
        }
        statusEl.textContent = prefix + ' Réessayez dans ' + formatDuration(left) + '.';
      }
      render();
      statusCountdownTimer = setInterval(function () {
        left--;
        render();
      }, 1000);
    }

    function getOtpValue() {
      return otpCells.map(function (c) { return c.value.replace(/\D/g, ''); }).join('');
    }

    function syncFilledClasses() {
      otpCells.forEach(function (c) {
        c.classList.toggle('is-filled', c.value.length === 1);
      });
    }

    function clearOtp() {
      otpCells.forEach(function (c) { c.value = ''; c.classList.remove('is-filled', 'is-error'); });
    }

    function shakeOtp() {
      otpGrid.classList.remove('is-shaking');
      void otpGrid.offsetWidth;
      otpGrid.classList.add('is-shaking');
      otpCells.forEach(function (c) { c.classList.add('is-error'); });
    }

    function fillFromString(startIdx, raw) {
      const digits = String(raw || '').replace(/\D/g, '').slice(0, OTP_LEN);
      if (!digits) return;
      for (let i = 0; i < digits.length && (startIdx + i) < OTP_LEN; i++) {
        otpCells[startIdx + i].value = digits[i];
        otpCells[startIdx + i].classList.remove('is-error');
      }
      syncFilledClasses();
      const nextFocus = Math.min(OTP_LEN - 1, startIdx + digits.length);
      otpCells[nextFocus].focus();
      otpCells[nextFocus].select();
      if (getOtpValue().length === OTP_LEN) {
        stepCode.requestSubmit();
      }
    }

    otpCells.forEach(function (cell, idx) {
      cell.addEventListener('input', function () {
        const cleaned = cell.value.replace(/\D/g, '');
        if (cleaned.length > 1) {
          fillFromString(idx, cleaned);
          return;
        }
        cell.value = cleaned;
        cell.classList.remove('is-error');
        syncFilledClasses();
        if (cleaned && idx < OTP_LEN - 1) {
          otpCells[idx + 1].focus();
          otpCells[idx + 1].select();
        }
        if (getOtpValue().length === OTP_LEN) {
          stepCode.requestSubmit();
        }
      });

      cell.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace') {
          if (cell.value) {
            cell.value = '';
            syncFilledClasses();
          } else if (idx > 0) {
            e.preventDefault();
            otpCells[idx - 1].value = '';
            syncFilledClasses();
            otpCells[idx - 1].focus();
          }
        } else if (e.key === 'ArrowLeft' && idx > 0) {
          e.preventDefault();
          otpCells[idx - 1].focus();
          otpCells[idx - 1].select();
        } else if (e.key === 'ArrowRight' && idx < OTP_LEN - 1) {
          e.preventDefault();
          otpCells[idx + 1].focus();
          otpCells[idx + 1].select();
        }
      });

      cell.addEventListener('paste', function (e) {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text');
        fillFromString(0, text);
      });

      cell.addEventListener('focus', function () {
        cell.select();
      });
    });

    function startResendCooldown(sec) {
      clearInterval(resendTimer);
      let left = sec || 30;
      resendBtn.disabled = true;
      resendBtn.textContent = 'Renvoyer (' + left + 's)';
      resendTimer = setInterval(function () {
        left--;
        if (left <= 0) {
          clearInterval(resendTimer);
          resendBtn.disabled = false;
          resendBtn.textContent = 'Renvoyer';
        } else {
          resendBtn.textContent = 'Renvoyer (' + left + 's)';
        }
      }, 1000);
    }

    function closeModal(ok) {
      backdrop.hidden = true;
      setStatus('', false);
      clearInterval(resendTimer);
      if (pendingResolver) {
        const res = pendingResolver;
        pendingResolver = null;
        res(Boolean(ok));
      }
    }

    closeBtn.addEventListener('click', function () { closeModal(false); });
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !backdrop.hidden) closeModal(false);
    });

    backBtn.addEventListener('click', function () {
      stepCode.hidden = true;
      stepEmail.hidden = false;
      setStatus('', false);
      clearInterval(resendTimer);
      emailInput.focus();
    });

    async function sendOtp(email) {
      const res = await fetch(apiUrl('/api/auth/request-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email })
      });
      const data = await res.json().catch(function () { return {}; });
      if (!res.ok) {
        const err = new Error(data.error || ('Erreur (' + res.status + ')'));
        const retrySec = Number(data.retryAfterSec || res.headers.get('retry-after')) || 0;
        if (res.status === 429 && retrySec > 0) err.retryAfterSec = retrySec;
        throw err;
      }
      return data;
    }

    resendBtn.addEventListener('click', async function () {
      if (!currentEmail || resendBtn.disabled) return;
      setStatus('', false);
      resendBtn.disabled = true;
      resendBtn.textContent = 'Envoi…';
      try {
        await sendOtp(currentEmail);
        clearOtp();
        otpCells[0].focus();
        setStatus('Nouveau code envoyé.', false);
        startResendCooldown(30);
      } catch (err) {
        if (err && err.retryAfterSec) setRetryCountdown('Trop de demandes de code.', err.retryAfterSec);
        else setStatus(err && err.message ? err.message : String(err), true);
        resendBtn.disabled = false;
        resendBtn.textContent = 'Renvoyer';
      }
    });

    stepEmail.addEventListener('submit', async function (e) {
      e.preventDefault();
      setStatus('', false);
      const email = emailInput.value.trim().toLowerCase();
      if (!email) return;
      sendBtn.disabled = true;
      sendBtn.textContent = 'Envoi…';
      try {
        await sendOtp(email);
        currentEmail = email;
        sentEmailEl.textContent = email;
        stepEmail.hidden = true;
        stepCode.hidden = false;
        clearOtp();
        otpCells[0].focus();
        startResendCooldown(30);
        setStatus('Vérifiez votre boîte mail (et les spams) puis saisissez le code.', false);
      } catch (err) {
        if (err && err.retryAfterSec) setRetryCountdown('Trop de demandes de code.', err.retryAfterSec);
        else setStatus(err && err.message ? err.message : String(err), true);
      } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Recevoir le code';
      }
    });

    stepCode.addEventListener('submit', async function (e) {
      e.preventDefault();
      setStatus('', false);
      const token = getOtpValue();
      if (token.length < OTP_LEN) {
        shakeOtp();
        setStatus('Saisissez les 6 chiffres du code reçu par email.', true);
        const firstEmpty = otpCells.find(function (c) { return !c.value; }) || otpCells[0];
        firstEmpty.focus();
        return;
      }
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Vérification…';
      try {
        const res = await fetch(apiUrl('/api/auth/verify-otp'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: currentEmail, token: token })
        });
        const data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data.access_token) {
          const err = new Error(data.error || 'Code incorrect ou expiré.');
          const retrySec = Number(data.retryAfterSec || res.headers.get('retry-after')) || 0;
          if (res.status === 429 && retrySec > 0) err.retryAfterSec = retrySec;
          throw err;
        }
        saveSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token || '',
          expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
          user: data.user || { email: currentEmail }
        });
        if (JA.toast) JA.toast('Connecté : ' + (data.user && data.user.email ? data.user.email : currentEmail));
        if (JA.initLsp) JA.initLsp();
        closeModal(true);
      } catch (err) {
        shakeOtp();
        if (err && err.retryAfterSec) setRetryCountdown('Trop de tentatives.', err.retryAfterSec);
        else setStatus(err && err.message ? err.message : String(err), true);
      } finally {
        verifyBtn.disabled = false;
        verifyBtn.textContent = 'Vérifier et exécuter';
      }
    });

    return backdrop;
  }

  function openLoginModal() {
    const el = ensureModal();
    const stepEmail = el.querySelector('#auth-step-email');
    const stepCode = el.querySelector('#auth-step-code');
    const emailInput = el.querySelector('#auth-email-input');
    stepEmail.hidden = false;
    stepCode.hidden = true;
    el.hidden = false;
    setTimeout(function () { if (emailInput) emailInput.focus(); }, 40);
    return new Promise(function (resolve) {
      pendingResolver = resolve;
    });
  }

  async function ensureSignedIn() {
    const token = await refreshIfNeeded();
    if (token) return true;
    return openLoginModal();
  }

  function signOut() {
    saveSession(null);
    if (JA.LSP && JA.LSP.disconnect) JA.LSP.disconnect();
    if (JA.toast) JA.toast('Déconnecté.');
  }

  function initAuthUI() {
    syncAccountUI();
    const btn = document.getElementById('btn-auth-account');
    if (btn) {
      btn.addEventListener('click', function () {
        if (isSignedIn()) signOut();
        else openLoginModal();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuthUI);
  } else {
    initAuthUI();
  }

  JA.auth = {
    getAccessToken: getAccessToken,
    refreshIfNeeded: refreshIfNeeded,
    getUser: getUser,
    isSignedIn: isSignedIn,
    ensureSignedIn: ensureSignedIn,
    openLoginModal: openLoginModal,
    signOut: signOut,
    scopedKey: scopedKey,
    readScoped: readScoped,
    writeScoped: writeScoped,
    removeScoped: removeScoped
  };
})(window.JA = window.JA || {});
