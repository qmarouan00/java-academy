/* ==========================================================================
   Java Academy — Minimal server-side WebSocket (RFC 6455) implementation.
   Zero dependency; only what the LSP bridge needs: text frames, ping/pong,
   close and fragmented messages.
   ========================================================================== */
'use strict';

const crypto = require('crypto');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MESSAGE_BYTES = 8 * 1024 * 1024;

function frame(opcode, payload) {
  const body = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload || ''), 'utf8');
  const len = body.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  header[0] = 0x80 | (opcode & 0x0f);
  return Buffer.concat([header, body]);
}

class WsConnection {
  constructor(socket, handlers) {
    this.socket = socket;
    this.handlers = handlers || {};
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragmentOpcode = 0;
    this.fragmentBytes = 0;
    this.closed = false;
    this.started = false;

    socket.setNoDelay(true);
    socket.setTimeout(0);
    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('close', () => this._finish());
    socket.on('error', () => this._finish());
    socket.on('end', () => this._finish());

    // Keepalive ping (25s) pour éviter la coupure des proxies cloud (Railway/Cloudflare)
    this.pingTimer = setInterval(() => {
      if (!this.closed) this._sendRaw(frame(0x9, Buffer.alloc(0)));
    }, 25000);
    if (this.pingTimer.unref) this.pingTimer.unref();

    // Let the caller keep a reference before any buffered frame is processed.
    queueMicrotask(() => { this.started = true; });
  }

  processHead(head) {
    if (head && head.length) {
      queueMicrotask(() => this._onData(head));
    }
  }

  _finish() {
    if (this.closed) return;
    this.closed = true;
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    try { this.socket.destroy(); } catch (_e) { /* ignore */ }
    if (typeof this.handlers.onclose === 'function') {
      try { this.handlers.onclose(); } catch (_e) { /* ignore */ }
    }
  }

  _onData(chunk) {
    if (this.closed || !chunk || !chunk.length) return;
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
    try {
      while (this._readFrame()) { /* consume all complete frames */ }
    } catch (_e) {
      this.close(1002, 'Protocol error');
    }
  }

  _readFrame() {
    const buf = this.buffer;
    if (buf.length < 2) return false;

    const b0 = buf[0];
    const b1 = buf[1];
    const fin = (b0 & 0x80) !== 0;
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let len = b1 & 0x7f;
    let offset = 2;

    if (!masked) {
      // Client-to-server frames must be masked per RFC 6455.
      this.close(1002, 'Unmasked frame');
      return false;
    }

    if (len === 126) {
      if (buf.length < offset + 2) return false;
      len = buf.readUInt16BE(offset);
      offset += 2;
    } else if (len === 127) {
      if (buf.length < offset + 8) return false;
      const big = buf.readBigUInt64BE(offset);
      if (big > BigInt(MAX_MESSAGE_BYTES)) {
        this.close(1009, 'Message too big');
        return false;
      }
      len = Number(big);
      offset += 8;
    }

    if (len > MAX_MESSAGE_BYTES) {
      this.close(1009, 'Message too big');
      return false;
    }

    if (buf.length < offset + 4 + len) return false;
    const mask = buf.subarray(offset, offset + 4);
    offset += 4;
    const payload = Buffer.allocUnsafe(len);
    for (let i = 0; i < len; i++) payload[i] = buf[offset + i] ^ mask[i & 3];
    this.buffer = buf.subarray(offset + len);

    if (opcode === 0x8) {
      // close
      this._sendRaw(frame(0x8, payload.subarray(0, 2)));
      this._finish();
      return false;
    }
    if (opcode === 0x9) {
      // ping -> pong
      this._sendRaw(frame(0xA, payload));
      return true;
    }
    if (opcode === 0xA) {
      // pong
      return true;
    }

    if (opcode === 0x0) {
      if (!this.fragmentOpcode) {
        this.close(1002, 'Unexpected continuation');
        return false;
      }
      this.fragments.push(payload);
      this.fragmentBytes += payload.length;
      if (!fin) return true;
      const full = Buffer.concat(this.fragments);
      const op = this.fragmentOpcode;
      this.fragments = [];
      this.fragmentOpcode = 0;
      this.fragmentBytes = 0;
      this._dispatch(op, full);
      return true;
    }

    if (opcode === 0x1 || opcode === 0x2) {
      if (!fin) {
        this.fragmentOpcode = opcode;
        this.fragments = [payload];
        this.fragmentBytes = payload.length;
        return true;
      }
      this._dispatch(opcode, payload);
      return true;
    }

    this.close(1002, 'Unsupported opcode');
    return false;
  }

  _dispatch(opcode, payload) {
    // Both text and binary messages are UTF-8 JSON in the LSP bridge.
    const text = opcode === 0x2 ? payload.toString('utf8') : payload.toString('utf8');
    if (typeof this.handlers.onmessage === 'function') {
      try { this.handlers.onmessage(text); } catch (_e) { /* ignore */ }
    }
  }

  _sendRaw(buf) {
    if (this.closed) return;
    try { this.socket.write(buf); } catch (_e) { this._finish(); }
  }

  sendText(text) {
    if (this.closed) return;
    this._sendRaw(frame(0x1, Buffer.from(String(text), 'utf8')));
  }

  close(code, reason) {
    if (this.closed) return;
    const reasonBuf = Buffer.from(String(reason || ''), 'utf8').subarray(0, 123);
    const payload = Buffer.alloc(2 + reasonBuf.length);
    payload.writeUInt16BE(code || 1000, 0);
    reasonBuf.copy(payload, 2);
    this._sendRaw(frame(0x8, payload));
    // Give the close frame a chance to flush, then destroy.
    setTimeout(() => this._finish(), 40).unref();
  }
}

/**
 * Perform the WebSocket handshake on an HTTP upgrade socket.
 * Returns null if the request is not a valid WebSocket upgrade.
 */
function acceptUpgrade(req, socket, head, handlers) {
  const key = req.headers['sec-websocket-key'];
  const upgrade = String(req.headers.upgrade || '').toLowerCase();
  if (!key || upgrade !== 'websocket') {
    try { socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); } catch (_e) { /* ignore */ }
    socket.destroy();
    return null;
  }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  );
  const conn = new WsConnection(socket, handlers);
  conn.processHead(head);
  return conn;
}

module.exports = { acceptUpgrade, WsConnection };
