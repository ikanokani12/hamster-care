"use strict";

/** "Uxxxx,Uyyyy" → ["Uxxxx","Uyyyy"] */
function parseIdList(value) {
  return String(value || "")
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseFlag(value) {
  return /^(1|true|yes|on)$/i.test(String(value || "").trim());
}

module.exports = { parseIdList, parseFlag };
