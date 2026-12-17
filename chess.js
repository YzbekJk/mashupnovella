// Шахматный движок: правила, проверка ходов, мат/пат/ничьи, простой ИИ.
(function (g) {
  'use strict';
  var N_OFF = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  var K_OFF = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  var Z_OFF = [[-4,-3],[-4,3],[4,-3],[4,3],[-3,-4],[-3,4],[3,-4],[3,4]]; // зебра: 4 в одну сторону, 3 в другую
  var B_DIR = [[-1,-1],[-1,1],[1,-1],[1,1]], R_DIR = [[-1,0],[1,0],[0,-1],[0,1]];
  var opp = function (c) { return c === 'w' ? 'b' : 'w'; };

  function start() {
    var s = fromFEN('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    s.b[62] = 'wZ'; s.b[6] = 'bZ'; // правые кони (линия g) — зебры
    return s;
  }
  function fromFEN(fen) {
    var p = fen.split(' '), b = [], i, ch;
    p[0].split('/').forEach(function (row) {
      for (i = 0; i < row.length; i++) {
        ch = row[i];
        if (/\d/.test(ch)) { for (var k = 0; k < +ch; k++) b.push(null); }
        else b.push((ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase());
      }
    });
    var cs = p[2] || '-';
    return {
      b: b, t: p[1] || 'w',
      c: { wK: +(cs.indexOf('K') >= 0), wQ: +(cs.indexOf('Q') >= 0), bK: +(cs.indexOf('k') >= 0), bQ: +(cs.indexOf('q') >= 0) },
      ep: p[3] && p[3] !== '-' ? (8 - +p[3][1]) * 8 + (p[3].charCodeAt(0) - 97) : -1,
      hm: +(p[4] || 0), fm: +(p[5] || 1), cr: { w: 0, b: 0 }
    };
  }

  function attacked(b, sq, by) {
    var r = sq >> 3, f = sq & 7, i, o, d, rr, ff, p;
    var pr = by === 'w' ? r + 1 : r - 1;
    if (pr >= 0 && pr < 8) {
      if (f > 0 && b[pr * 8 + f - 1] === by + 'P') return true;
      if (f < 7 && b[pr * 8 + f + 1] === by + 'P') return true;
    }
    for (i = 0; i < 8; i++) {
      o = N_OFF[i]; rr = r + o[0]; ff = f + o[1];
      if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8 && b[rr * 8 + ff] === by + 'N') return true;
      o = K_OFF[i]; rr = r + o[0]; ff = f + o[1];
      if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8 && b[rr * 8 + ff] === by + 'K') return true;
      o = Z_OFF[i]; rr = r + o[0]; ff = f + o[1];
      if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8 && b[rr * 8 + ff] === by + 'Z') return true;
    }
    for (i = 0; i < 4; i++) {
      for (d = 0; d < 2; d++) {
        var dir = d ? R_DIR[i] : B_DIR[i], t = d ? 'R' : 'B';
        rr = r + dir[0]; ff = f + dir[1];
        while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
          p = b[rr * 8 + ff];
          if (p) { if (p[0] === by && (p[1] === t || p[1] === 'Q')) return true; break; }
          rr += dir[0]; ff += dir[1];
        }
      }
    }
    return false;
  }

  function pseudo(s) {
    var b = s.b, me = s.t, en = opp(me), out = [], sq, p, r, f, i, rr, ff, o, t, dir, k;
    for (sq = 0; sq < 64; sq++) {
      p = b[sq];
      if (!p || p[0] !== me) continue;
      r = sq >> 3; f = sq & 7;
      if (p[1] === 'P') {
        dir = me === 'w' ? -1 : 1;
        var promoRow = me === 'w' ? 0 : 7, startRow = me === 'w' ? 6 : 1, nr = r + dir;
        var add = function (to, extra) {
          if ((to >> 3) === promoRow) ['Q','R','B','N'].forEach(function (x) { out.push({ from: sq, to: to, promo: x }); });
          else { var m = { from: sq, to: to }; if (extra) m.ep = true; out.push(m); }
        };
        if (!b[nr * 8 + f]) {
          add(nr * 8 + f);
          if (r === startRow && !b[(r + 2 * dir) * 8 + f]) out.push({ from: sq, to: (r + 2 * dir) * 8 + f });
        }
        for (k = -1; k <= 1; k += 2) {
          ff = f + k;
          if (ff < 0 || ff > 7) continue;
          t = nr * 8 + ff;
          if (b[t] && b[t][0] === en) add(t);
          else if (t === s.ep && !b[t]) add(t, true);
        }
      } else if (p[1] === 'N' || p[1] === 'K' || p[1] === 'Z') {
        var offs = p[1] === 'N' ? N_OFF : p[1] === 'Z' ? Z_OFF : K_OFF;
        for (i = 0; i < 8; i++) {
          o = offs[i]; rr = r + o[0]; ff = f + o[1];
          if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue;
          t = rr * 8 + ff;
          if (!b[t] || b[t][0] === en) out.push({ from: sq, to: t });
        }
        if (p[1] === 'K') {
          var home = me === 'w' ? 60 : 4, rk = me + 'R';
          if (sq === home && !attacked(b, home, en)) {
            if (s.c[me + 'K'] && b[home + 3] === rk && !b[home + 1] && !b[home + 2] &&
                !attacked(b, home + 1, en) && !attacked(b, home + 2, en))
              out.push({ from: sq, to: home + 2, castle: 'K' });
            if (s.c[me + 'Q'] && b[home - 4] === rk && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
                !attacked(b, home - 1, en) && !attacked(b, home - 2, en))
              out.push({ from: sq, to: home - 2, castle: 'Q' });
          }
        }
      } else {
        var dirs = p[1] === 'B' ? B_DIR : p[1] === 'R' ? R_DIR : B_DIR.concat(R_DIR);
        for (i = 0; i < dirs.length; i++) {
          rr = r + dirs[i][0]; ff = f + dirs[i][1];
          while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
            t = rr * 8 + ff;
            if (b[t]) { if (b[t][0] === en) out.push({ from: sq, to: t }); break; }
            out.push({ from: sq, to: t });
            rr += dirs[i][0]; ff += dirs[i][1];
          }
        }
      }
    }
    return out;
  }

  function make(s, m) {
    var me = s.t, cr = { w: s.cr.w, b: s.cr.b };
    if (m.drop) { // круассан съеден: пешка возвращается фигурой
      var db = s.b.slice(); db[m.to] = me + m.drop; cr[me]--;
      return { b: db, t: opp(me), c: s.c, ep: -1, hm: 0, fm: s.fm + (me === 'b' ? 1 : 0), cr: cr };
    }
    var b = s.b.slice(), p = b[m.from], cap = b[m.to];
    var c = { wK: s.c.wK, wQ: s.c.wQ, bK: s.c.bK, bQ: s.c.bQ };
    b[m.to] = p; b[m.from] = null;
    if (m.ep) { b[(m.from >> 3) * 8 + (m.to & 7)] = null; cap = 'x'; cr[me]++; }
    if (m.castle === 'K') { b[m.from + 1] = b[m.from + 3]; b[m.from + 3] = null; }
    if (m.castle === 'Q') { b[m.from - 1] = b[m.from - 4]; b[m.from - 4] = null; }
    if (m.promo) b[m.to] = me + m.promo;
    if (p[1] === 'K') { c[me + 'K'] = 0; c[me + 'Q'] = 0; }
    [m.from, m.to].forEach(function (x) {
      if (x === 0) c.bQ = 0; else if (x === 7) c.bK = 0; else if (x === 56) c.wQ = 0; else if (x === 63) c.wK = 0;
    });
    return {
      b: b, t: opp(me), c: c,
      ep: p[1] === 'P' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1,
      hm: p[1] === 'P' || cap ? 0 : s.hm + 1,
      fm: s.fm + (me === 'b' ? 1 : 0), cr: cr
    };
  }

  function inCheck(s) {
    return attacked(s.b, s.b.indexOf(s.t + 'K'), opp(s.t));
  }
  function legal(s) {
    var me = s.t, en = opp(me), out = [], ms = pseudo(s), i, n;
    for (i = 0; i < ms.length; i++) {
      n = make(s, ms[i]);
      if (!attacked(n.b, n.b.indexOf(me + 'K'), en)) out.push(ms[i]);
    }
    if (s.cr[me] > 0) { // съесть круассан: пустая клетка на своих двух первых горизонталях
      var base = me === 'w' ? 48 : 0, d, x;
      for (i = 0; i < 16; i++) {
        if (s.b[base + i]) continue;
        for (d = 0; d < 3; d++) {
          x = { from: -1, to: base + i, drop: 'RBN'[d] };
          n = make(s, x);
          if (!attacked(n.b, n.b.indexOf(me + 'K'), en)) out.push(x);
        }
      }
    }
    return out;
  }

  function key(s) {
    return s.b.map(function (x) { return x || '-'; }).join('') + s.t + s.c.wK + s.c.wQ + s.c.bK + s.c.bQ + 'c' + s.cr.w + s.cr.b;
  }
  function insufficient(b) {
    var ps = [], i;
    for (i = 0; i < 64; i++) if (b[i] && b[i][1] !== 'K') ps.push([b[i][1], ((i >> 3) + (i & 7)) & 1]);
    if (!ps.length) return true;
    if (ps.length === 1 && (ps[0][0] === 'B' || ps[0][0] === 'N')) return true;
    return ps.every(function (x) { return x[0] === 'B' && x[1] === ps[0][1]; });
  }
  // keys — список позиций партии для подсчёта повторов
  function status(s, keys) {
    var ms = legal(s), chk = inCheck(s), res = { over: false, check: chk, moves: ms };
    if (!ms.length) { res.over = true; res.result = chk ? 'mate' : 'stalemate'; }
    else if (!s.cr.w && !s.cr.b && insufficient(s.b)) { res.over = true; res.result = 'material'; }
    else if (s.hm >= 100) { res.over = true; res.result = 'fifty'; }
    else if (keys) {
      var k = key(s), n = 0;
      keys.forEach(function (x) { if (x === k) n++; });
      if (n >= 3) { res.over = true; res.result = 'repetition'; }
    }
    return res;
  }

  function perft(s, d) {
    if (d === 0) return 1;
    var ms = legal(s), n = 0, i;
    if (d === 1) return ms.length;
    for (i = 0; i < ms.length; i++) n += perft(make(s, ms[i]), d - 1);
    return n;
  }

  // ---------- Простой ИИ ----------
  var VAL = { P: 100, Z: 250, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  function evaluate(s) { // с точки зрения того, чей ход
    var sc = 0, i, p, r, f, v, center;
    for (i = 0; i < 64; i++) {
      p = s.b[i];
      if (!p) continue;
      r = i >> 3; f = i & 7;
      center = 7 - (Math.abs(r - 3.5) + Math.abs(f - 3.5));
      v = VAL[p[1]];
      if (p[1] === 'N' || p[1] === 'B') v += center * 4;
      else if (p[1] === 'P') v += (p[0] === 'w' ? 6 - r : r - 1) * 6 + (f > 1 && f < 6 ? center : 0);
      sc += p[0] === 'w' ? v : -v;
    }
    sc += (s.cr.w - s.cr.b) * 280; // круассан — запас фигуры
    return s.t === 'w' ? sc : -sc;
  }
  function order(ms, s) {
    ms.forEach(function (m) {
      var cp = s.b[m.to];
      m.o = m.drop ? 50 : (cp ? VAL[cp[1]] * 10 - VAL[s.b[m.from][1]] : m.ep ? 900 : 0) + (m.promo ? 800 : 0);
    });
    ms.sort(function (a, b) { return b.o - a.o; });
  }
  function quiesce(s, alpha, beta, q) {
    var stand = evaluate(s);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (q >= 4) return alpha;
    var ms = legal(s).filter(function (m) { return s.b[m.to] || m.ep || m.promo; }), i, v;
    order(ms, s);
    for (i = 0; i < ms.length; i++) {
      v = -quiesce(make(s, ms[i]), -beta, -alpha, q + 1);
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function negamax(s, depth, alpha, beta, ply) {
    var ms = legal(s), i, v;
    if (!ms.length) return inCheck(s) ? -30000 + ply : 0;
    if (s.hm >= 100 || (!s.cr.w && !s.cr.b && insufficient(s.b))) return 0;
    if (depth === 0) return quiesce(s, alpha, beta, 0);
    order(ms, s);
    for (i = 0; i < ms.length; i++) {
      v = -negamax(make(s, ms[i]), depth - 1, -beta, -alpha, ply + 1);
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function best(s, depth) {
    var ms = legal(s), bestM = null, bestV = -Infinity, i, v;
    order(ms, s);
    for (i = 0; i < ms.length; i++) {
      v = -negamax(make(s, ms[i]), (depth || 3) - 1, -Infinity, Infinity, 1) + Math.random() * 6;
      if (v > bestV) { bestV = v; bestM = ms[i]; }
    }
    return bestM;
  }

  var api = { start: start, fromFEN: fromFEN, legal: legal, make: make, status: status, inCheck: inCheck, key: key, perft: perft, best: best, attacked: attacked };
  if (typeof module !== 'undefined') module.exports = api; else g.Chess = api;
})(this);
