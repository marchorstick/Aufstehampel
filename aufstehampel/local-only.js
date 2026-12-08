/* Babyphone: Bild, Ton und Steuerung nur im Heim-WLAN.
   Beide Seiten akzeptieren ausschliesslich direkte Verbindungen ("host") über private Adressen.
   Kein STUN, kein TURN (siehe iceServers: [] beim Aufbau) – es gibt keinen Weg übers Internet. */
(function () {
  const PC = window.RTCPeerConnection || window.webkitRTCPeerConnection;
  if (!PC) return;

  function isLocal(addr) {
    if (!addr) return false;
    addr = addr.toLowerCase().replace(/^\[|\]$/g, "");
    if (addr.endsWith(".local")) return true;                     // iOS/Safari verschleierte Adressen (mDNS, nur im LAN auflösbar)
    if (/^10\./.test(addr) || /^192\.168\./.test(addr) || /^169\.254\./.test(addr)) return true;
    const m = addr.match(/^172\.(\d+)\./);
    if (m && +m[1] >= 16 && +m[1] <= 31) return true;
    if (addr.includes(":")) return /^fe[89ab]/.test(addr) || /^f[cd]/.test(addr); // link-local + ULA, keine öffentliche IPv6
    return false;
  }
  function ok(line) {
    const p = String(line).replace(/^a=/, "").trim().split(/\s+/);
    return p[6] === "typ" && p[7] === "host" && isLocal(p[4]);
  }
  window.LOCAL_ONLY = { isLocal, ok, ICE: { iceServers: [] } };

  const add = PC.prototype.addIceCandidate;
  PC.prototype.addIceCandidate = function (c, ...rest) {
    const s = c && typeof c === "object" ? c.candidate : c;
    if (s && !ok(s)) return Promise.resolve();                     // fremde/öffentliche Adresse: verwerfen
    return add.call(this, c, ...rest);
  };
  const srd = PC.prototype.setRemoteDescription;
  PC.prototype.setRemoteDescription = function (d, ...rest) {
    if (d && d.sdp) {
      const sdp = d.sdp.split("\r\n").filter(l => !l.startsWith("a=candidate:") || ok(l)).join("\r\n");
      d = { type: d.type, sdp };
    }
    return srd.call(this, d, ...rest);
  };
})();
