/* Effets visuels : apparition au defilement et halo qui suit la souris */
(function () {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { return; }

    document.addEventListener("DOMContentLoaded", function () {
        var root = document.documentElement;

        if (window.matchMedia("(hover: hover)").matches) {
            var raf = null, x = 0, y = 0;
            window.addEventListener("pointermove", function (e) {
                x = e.clientX; y = e.clientY;
                if (raf) { return; }
                raf = requestAnimationFrame(function () {
                    root.style.setProperty("--mx", x + "px");
                    root.style.setProperty("--my", y + "px");
                    raf = null;
                });
            }, { passive: true });
        }

        if (!("IntersectionObserver" in window)) { return; }
        var items = document.querySelectorAll(".section h2, .section .text, .card, .chip, .more");
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) { return; }
                var el = entry.target;
                io.unobserve(el);
                el.classList.add("in");
                setTimeout(function () {
                    el.classList.remove("reveal", "in");
                    el.style.transitionDelay = "";
                }, 1100);
            });
        }, { threshold: 0.12 });

        items.forEach(function (el, i) {
            el.classList.add("reveal");
            el.style.transitionDelay = ((i % 4) * 90) + "ms";
            io.observe(el);
        });

        /* securite anti-blocage : si l'observateur n'a rien declenche apres 4 s, on affiche ce qui est a l'ecran */
        setTimeout(function () {
            document.querySelectorAll('.reveal:not(.in)').forEach(function (el) {
                if (el.getBoundingClientRect().top < window.innerHeight * 1.2) { el.classList.add('in'); }
            });
        }, 4000);
    });
})();
/* Fenetre des competences : un clic sur un bloc ouvre ses competences, le fond s'assombrit */
(function () {
    document.addEventListener("DOMContentLoaded", function () {
        var dlg = document.getElementById("skill-dialog");
        if (!dlg || typeof dlg.showModal !== "function") { return; }

        var blocks = document.querySelectorAll(".skill-block");
        var num = document.getElementById("skill-dialog-num");
        var title = document.getElementById("skill-dialog-title");
        var pills = document.getElementById("skill-dialog-pills");

        function openFor(block) {
            num.textContent = block.querySelector(".num").textContent;
            title.textContent = block.querySelector("h3").textContent;
            pills.innerHTML = "";
            Array.prototype.forEach.call(block.querySelectorAll(".pills .pill"), function (p) {
                pills.appendChild(p.cloneNode(true));
            });
            dlg.showModal();
        }

        Array.prototype.forEach.call(blocks, function (block) {
            block.addEventListener("click", function () { openFor(block); });
            block.addEventListener("keydown", function (e) {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openFor(block); }
            });
        });

        dlg.querySelector(".dlg-close").addEventListener("click", function () { dlg.close(); });

        /* clic en dehors de la fenetre = fermer */
        dlg.addEventListener("click", function (e) {
            if (e.target === dlg) { dlg.close(); }
        });

        /* le contenu copie ne suivrait pas un changement de langue : on ferme */
        document.addEventListener("langchange", function () { if (dlg.open) { dlg.close(); } });
    });
})();
/* Demarrage de l'accueil :
   - a chaque fois : circuit anime en fond et phrases qui defilent sous le nom
   - seulement a la premiere arrivee de la visite : ecran YK (~4,5 s), nom et
     presentation tapes lettre par lettre, puis apparition de la fleche */
(function () {
    var root = document.documentElement;
    if (!root.classList.contains("page-home")) { return; }

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var INTRO_MS = 4500;   /* duree de l'ecran YK avant son effacement */
    var FADE_MS = 600;     /* duree de l'effacement */
    var SEEN_KEY = "introYK";

    /* ecran YK et texte tape deja vus pendant cette visite (meme onglet) :
       on ne les remontre pas, le texte s'affiche directement */
    var seen = false;
    try {
        seen = sessionStorage.getItem(SEEN_KEY) === "1";
        sessionStorage.setItem(SEEN_KEY, "1");
    } catch (e) {}
    var showYK = !reduce && !seen;

    /* ajoute tout de suite (script charge dans <head>) pour que l'ecran YK
       couvre la page des le premier affichage ; sans JavaScript il reste cache */
    if (showYK) { root.classList.add("intro", "intro-yk", "intro-running"); }

    document.addEventListener("DOMContentLoaded", function () {
        var hero = document.querySelector(".hero");
        var canvas = document.querySelector(".hero-circuit");
        if (hero && canvas && canvas.getContext) { startCircuit(hero, canvas, reduce); }
        var rotator = makeRotator(document.querySelector(".hero .role-rotator"), reduce);

        /* retour sur l'accueil (ou moins d'animations) : les phrases demarrent tout de suite */
        if (!showYK) { if (rotator) { rotator.start(); } return; }

        var pre = document.getElementById("preloader");
        var arrow = document.querySelector(".scroll-down");
        var jobs = prepareTyping([
            [".hero .name", 60],
            [".hero .hero-text", 14]
        ]);
        /* les phrases commencent a defiler une fois le nom ecrit */
        jobs.splice(1, 0, { start: function () { if (rotator) { rotator.start(); } }, done: false });

        function startPage() {
            runTyping(jobs);
            setTimeout(function () { if (arrow) { arrow.classList.add("is-visible"); } }, 700);
        }

        var ended = false;
        var timer = setTimeout(endIntro, INTRO_MS);

        /* un clic, une touche ou la molette font passer l'ecran YK */
        var SKIP = ["pointerdown", "keydown", "wheel"];
        SKIP.forEach(function (ev) { document.addEventListener(ev, endIntro, { passive: true }); });

        function endIntro() {
            if (ended) { return; }
            ended = true;
            clearTimeout(timer);
            SKIP.forEach(function (ev) { document.removeEventListener(ev, endIntro, { passive: true }); });
            if (pre) { pre.classList.add("is-done"); }
            setTimeout(function () {
                root.classList.remove("intro-running");
                if (pre) { pre.style.display = "none"; }
                startPage();
            }, FADE_MS);
        }
    });

    /* ---- Texte tape : une couche par-dessus le vrai texte, qui reste en place
       (la mise en page ne bouge pas et la traduction continue de fonctionner) ---- */
    function prepareTyping(list) {
        var jobs = [];
        list.forEach(function (item) {
            var el = document.querySelector(item[0]);
            if (!el) { return; }
            var layer = document.createElement("span");
            layer.className = "typed-layer";
            layer.setAttribute("aria-hidden", "true");
            el.classList.add("typing");
            el.appendChild(layer);
            jobs.push({ el: el, layer: layer, speed: item[1], done: false, timer: null });
        });
        /* changement de langue pendant la frappe : on affiche tout de suite le texte complet */
        document.addEventListener("langchange", function () { jobs.forEach(finish); });
        return jobs;
    }

    function fullText(job) {
        var s = "";
        Array.prototype.forEach.call(job.el.childNodes, function (n) {
            if (n !== job.layer) { s += n.textContent; }
        });
        return s.replace(/\s+/g, " ").trim();
    }

    function finish(job) {
        if (job.done) { return; }
        job.done = true;
        if (job.start) { job.start(); return; }   /* etape "demarrer les phrases" */
        clearTimeout(job.timer);
        if (job.layer.parentNode) { job.layer.parentNode.removeChild(job.layer); }
        job.el.classList.remove("typing");
    }

    function runTyping(jobs) {
        var i = 0;
        (function next() {
            var job = jobs[i++];
            if (!job) { return; }
            if (job.done) { next(); return; }
            if (job.start) { finish(job); next(); return; }
            var text = fullText(job);
            var k = 0;
            job.layer.classList.add("is-active");   /* curseur seulement sur le texte en cours */
            (function tick() {
                if (job.done) { return; }
                k++;
                job.layer.textContent = text.slice(0, k);
                if (k >= text.length) {
                    finish(job);
                    setTimeout(next, 250);
                    return;
                }
                job.timer = setTimeout(tick, job.speed);
            })();
        })();
    }

    /* ---- Phrases sous le nom : ecrite, gardee 2 s, effacee, puis la suivante, en boucle.
       Les phrases sont lues dans la liste cachee (traduite par i18n.js), le texte anime
       est affiche par CSS (attribut data-text) pour ne pas gener la traduction. ---- */
    function makeRotator(el, still) {
        if (!el) { return null; }
        var out = el.querySelector(".role-typed");
        var items = el.querySelectorAll(".role-list > span");
        if (!out || !items.length) { return null; }
        var TYPE = 70, ERASE = 35, HOLD = 2000, GAP = 400, STILL = 3500;
        var i = 0, k = 0, timer = null, running = false;

        el.classList.add("is-js");

        function phrase() { return items[i].textContent.replace(/\s+/g, " ").trim(); }
        function show(s) { out.setAttribute("data-text", s); }

        function type() {
            var p = phrase();
            k = Math.min(k + 1, p.length);
            show(p.slice(0, k));
            timer = setTimeout(k < p.length ? type : erase, k < p.length ? TYPE : HOLD);
        }

        function erase() {
            k = Math.max(k - 1, 0);
            show(phrase().slice(0, k));
            if (k > 0) { timer = setTimeout(erase, ERASE); return; }
            i = (i + 1) % items.length;
            timer = setTimeout(type, GAP);
        }

        /* moins d'animations : la phrase change d'un coup toutes les 3,5 s */
        function swap() {
            show(phrase());
            timer = setTimeout(function () { i = (i + 1) % items.length; swap(); }, STILL);
        }

        function start() {
            if (running) { return; }
            running = true;
            k = 0;
            if (still) { swap(); } else { type(); }
        }

        /* changement de langue : on reprend la phrase en cours dans la nouvelle langue */
        document.addEventListener("langchange", function () {
            if (!running) { return; }
            clearTimeout(timer);
            k = 0;
            if (still) { swap(); } else { type(); }
        });

        return { start: start };
    }

    /* ---- Circuit imprime anime : pistes, impulsions lumineuses et etincelles ---- */
    function startCircuit(hero, canvas, still) {
        var ctx = canvas.getContext("2d");
        if (!ctx) { return; }
        var layer = document.createElement("canvas");   /* pistes dessinees une seule fois */
        var lctx = layer.getContext("2d");
        var DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
        var START_DIRS = [0, 4, 1, 3, 5, 7];             /* horizontales et diagonales */
        var w = 0, h = 0, dpr = 1, traces = [], pulses = [], sparks = [], cmds = [];
        var raf = null, onScreen = true, last = 0, cmdWait = 0;
        /* commandes Linux qui sortent des pastilles */
        var COMMANDS = [
            "sudo apt update", "ls -la /etc", "ssh admin@srv-web01", "systemctl status nginx",
            "ip a", "ping -c 4 8.8.8.8", "chmod 640 app.conf", "journalctl -xe", "df -h",
            "grep -i error /var/log/syslog", "sudo ufw allow 22/tcp", "tail -f /var/log/auth.log",
            "whoami", "uname -a", "cat /etc/hosts", "dig yirmeyah.dev", "sudo adduser jeremy",
            "crontab -e", "top", "ip route show", "sudo systemctl restart ssh", "free -h",
            "chown www-data:www-data /var/www", "ss -tulpn", "rsync -av /home /backup"
        ];
        var CMD_FONT = "500 12px 'JetBrains Mono', ui-monospace, monospace";
        var avoid = null;
        var trace = "124, 200, 255", glow = "79, 155, 255", white = "255, 255, 255";

        function readColors() {
            var cs = getComputedStyle(hero);
            trace = cs.getPropertyValue("--accent2-rgb").trim() || trace;
            glow = cs.getPropertyValue("--accent-rgb").trim() || glow;
        }

        function rnd(a, b) { return a + Math.random() * (b - a); }

        /* trace des pistes sur une grille, sans se chevaucher, avec des virages a 45 degres */
        function buildTraces() {
            var cell = w < 700 ? 22 : 28;
            var cols = Math.ceil(w / cell) + 1, rows = Math.ceil(h / cell) + 1;
            var used = {};
            var target = Math.round(cols * rows / 9);
            traces = [];
            for (var tries = 0; traces.length < target && tries < target * 6; tries++) {
                var c = Math.floor(Math.random() * cols), r = Math.floor(Math.random() * rows);
                if (used[c + "," + r]) { continue; }
                var d = START_DIRS[Math.floor(Math.random() * START_DIRS.length)];
                var pts = [[c, r]], steps = 3 + Math.floor(Math.random() * 10);
                used[c + "," + r] = 1;
                for (var s = 0; s < steps; s++) {
                    if (s > 0 && Math.random() < 0.3) { d = (d + (Math.random() < 0.5 ? 1 : 7)) % 8; }
                    if (d === 2 || d === 6) { d = (d + (Math.random() < 0.5 ? 1 : 7)) % 8; }   /* pas de verticale */
                    var nc = c + DIRS[d][0], nr = r + DIRS[d][1], key = nc + "," + nr;
                    if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || used[key]) { break; }
                    used[key] = 1;
                    c = nc; r = nr;
                    pts.push([c, r]);
                }
                if (pts.length < 3) { continue; }
                var P = pts.map(function (p) { return { x: p[0] * cell, y: p[1] * cell }; });
                var len = [0];
                for (var j = 1; j < P.length; j++) {
                    len.push(len[j - 1] + Math.sqrt(Math.pow(P[j].x - P[j - 1].x, 2) + Math.pow(P[j].y - P[j - 1].y, 2)));
                }
                traces.push({ p: P, len: len, total: len[len.length - 1], flash: 0 });
            }
        }

        function drawLayer() {
            layer.width = canvas.width;
            layer.height = canvas.height;
            lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            lctx.clearRect(0, 0, w, h);
            lctx.lineCap = "round";
            lctx.lineJoin = "round";
            lctx.lineWidth = 1.2;
            lctx.strokeStyle = "rgba(" + trace + ",0.16)";
            traces.forEach(function (t) {
                lctx.beginPath();
                lctx.moveTo(t.p[0].x, t.p[0].y);
                for (var i = 1; i < t.p.length; i++) { lctx.lineTo(t.p[i].x, t.p[i].y); }
                lctx.stroke();
            });
            /* pastilles en bout de piste */
            traces.forEach(function (t) {
                var a = t.p[0], b = t.p[t.p.length - 1];
                lctx.fillStyle = "rgba(" + trace + ",0.3)";
                lctx.beginPath(); lctx.arc(a.x, a.y, 1.6, 0, Math.PI * 2); lctx.fill();
                lctx.strokeStyle = "rgba(" + trace + ",0.32)";
                lctx.beginPath(); lctx.arc(b.x, b.y, 3, 0, Math.PI * 2); lctx.stroke();
            });
        }

        function newSpark(anywhere) {
            var a = rnd(-0.6, -0.15);   /* vers le haut a droite, comme un flux */
            var v = rnd(25, 85);
            var cols = [trace, glow, white];
            return {
                x: anywhere ? rnd(0, w) : rnd(-40, w * 0.6), y: anywhere ? rnd(0, h) : rnd(h * 0.3, h + 40),
                vx: Math.cos(a) * v, vy: Math.sin(a) * v, len: rnd(6, 18),
                c: cols[Math.floor(Math.random() * cols.length)], ph: rnd(0, 6.28), base: rnd(0.25, 0.75)
            };
        }

        function resize() {
            var nw = hero.clientWidth, nh = hero.clientHeight;
            if (Math.abs(nw - w) < 2 && Math.abs(nh - h) < 2) { return; }
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = nw; h = nh;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            buildTraces();
            drawLayer();
            pulses = [];
            sparks = [];
            cmds = [];
            avoid = null;
            var n = Math.round(Math.max(20, Math.min(80, (w * h) / 18000)));
            for (var i = 0; i < n; i++) { sparks.push(newSpark(true)); }
            if (still) { draw(); }
        }

        function pointAt(t, s) {
            s = Math.max(0, Math.min(s, t.total));
            for (var i = 1; i < t.p.length; i++) {
                if (t.len[i] >= s) {
                    var seg = t.len[i] - t.len[i - 1] || 1, f = (s - t.len[i - 1]) / seg;
                    return { x: t.p[i - 1].x + (t.p[i].x - t.p[i - 1].x) * f, y: t.p[i - 1].y + (t.p[i].y - t.p[i - 1].y) * f };
                }
            }
            return t.p[t.p.length - 1];
        }

        /* zone du texte de l'accueil, ou les commandes ne doivent pas apparaitre */
        function textZone() {
            var box = hero.querySelector(".hero-left");
            if (!box) { return { x: 0, y: 0, w: 0, h: 0 }; }
            var hr = hero.getBoundingClientRect(), r = box.getBoundingClientRect();
            return { x: r.left - hr.left - 20, y: r.top - hr.top - 20, w: r.width + 40, h: r.height + 40 };
        }

        function overlap(a, b) {
            return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        }

        function spawnCmd(pad) {
            if (cmdWait > 0 || cmds.length >= 4 || Math.random() < 0.4) { return; }
            if (pad.x < 0 || pad.x > w || pad.y < 0 || pad.y > h) { return; }   /* pastille hors de l'ecran */
            if (!avoid) { avoid = textZone(); }
            var text = COMMANDS[Math.floor(Math.random() * COMMANDS.length)];
            ctx.font = CMD_FONT;
            var bw = ctx.measureText("$ " + text).width + 12, bh = 18;
            var x = pad.x + 8, y = pad.y - 22;
            if (x + bw > w - 8) { x = pad.x - 8 - bw; }       /* a gauche de la pastille si pas la place */
            if (y < 8) { y = pad.y + 6; }
            var box = { x: x, y: y, w: bw, h: bh };
            if (x < 8 || x + bw > w - 8 || y + bh > h - 8 || overlap(box, avoid)) { return; }
            for (var i = 0; i < cmds.length; i++) { if (overlap(box, cmds[i].box)) { return; } }
            var typing = text.length * 0.045;
            cmds.push({ text: text, x: x + 6, y: y + 13, box: box, age: 0, typing: typing, life: typing + 2.4 });
            cmdWait = 0.7;
        }

        function update(dt) {
            var want = Math.max(8, Math.min(45, Math.round(traces.length / 5)));
            if (traces.length && pulses.length < want && Math.random() < 0.35) {
                pulses.push({ t: traces[Math.floor(Math.random() * traces.length)], s: 0, v: rnd(70, 180), tail: rnd(40, 90), hit: false });
            }
            pulses = pulses.filter(function (p) {
                p.s += p.v * dt;
                if (!p.hit && p.s >= p.t.total) { p.hit = true; p.t.flash = 1; spawnCmd(p.t.p[p.t.p.length - 1]); }
                return p.s - p.tail < p.t.total;
            });
            traces.forEach(function (t) { if (t.flash > 0) { t.flash = Math.max(0, t.flash - dt * 2.2); } });
            cmdWait = Math.max(0, cmdWait - dt);
            cmds = cmds.filter(function (c) { c.age += dt; return c.age < c.life; });
            sparks.forEach(function (sp, i) {
                sp.x += sp.vx * dt;
                sp.y += sp.vy * dt;
                sp.ph += dt * 4;
                if (sp.x > w + 30 || sp.y < -30) { sparks[i] = newSpark(false); }
            });
        }

        function draw() {
            ctx.globalCompositeOperation = "source-over";
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(layer, 0, 0, w, h);
            ctx.globalCompositeOperation = "lighter";
            ctx.lineCap = "round";

            /* etincelles */
            ctx.lineWidth = 1.3;
            sparks.forEach(function (sp) {
                var a = sp.base * (0.55 + 0.45 * Math.sin(sp.ph));
                var n = Math.sqrt(sp.vx * sp.vx + sp.vy * sp.vy) || 1;
                ctx.strokeStyle = "rgba(" + sp.c + "," + a.toFixed(3) + ")";
                ctx.beginPath();
                ctx.moveTo(sp.x, sp.y);
                ctx.lineTo(sp.x - sp.vx / n * sp.len, sp.y - sp.vy / n * sp.len);
                ctx.stroke();
            });

            /* impulsions qui parcourent les pistes */
            pulses.forEach(function (p) {
                var t = p.t, s1 = Math.min(p.s, t.total), s0 = Math.max(0, p.s - p.tail);
                if (s1 <= s0) { return; }
                var a = pointAt(t, s0), b = pointAt(t, s1);
                var g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
                g.addColorStop(0, "rgba(" + trace + ",0)");
                g.addColorStop(1, "rgba(" + white + ",0.95)");
                ctx.strokeStyle = g;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                for (var i = 1; i < t.p.length; i++) {
                    if (t.len[i] > s0 && t.len[i] < s1) { ctx.lineTo(t.p[i].x, t.p[i].y); }
                }
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
                if (p.s <= t.total) {
                    var r = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 8);
                    r.addColorStop(0, "rgba(" + white + ",0.95)");
                    r.addColorStop(0.35, "rgba(" + trace + ",0.6)");
                    r.addColorStop(1, "rgba(" + trace + ",0)");
                    ctx.fillStyle = r;
                    ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill();
                }
            });

            /* la pastille s'allume quand une impulsion arrive au bout */
            traces.forEach(function (t) {
                if (t.flash <= 0) { return; }
                var e = t.p[t.p.length - 1];
                var r = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, 12);
                r.addColorStop(0, "rgba(" + white + "," + (0.9 * t.flash).toFixed(3) + ")");
                r.addColorStop(0.4, "rgba(" + glow + "," + (0.5 * t.flash).toFixed(3) + ")");
                r.addColorStop(1, "rgba(" + glow + ",0)");
                ctx.fillStyle = r;
                ctx.beginPath(); ctx.arc(e.x, e.y, 12, 0, Math.PI * 2); ctx.fill();
            });
            ctx.globalCompositeOperation = "source-over";

            /* commandes tapees puis effacees en fondu */
            if (!cmds.length) { return; }
            ctx.font = CMD_FONT;
            ctx.textBaseline = "alphabetic";
            cmds.forEach(function (c) {
                var fade = Math.min(1, c.age / 0.15, (c.life - c.age) / 0.8);
                var shown = Math.min(c.text.length, Math.floor(c.age / 0.045));
                var rise = Math.max(0, c.age - c.typing) * 4;
                var y = c.y - rise;
                ctx.fillStyle = "rgba(5, 15, 34," + (0.55 * fade).toFixed(3) + ")";
                ctx.fillRect(c.box.x, c.box.y - rise, c.box.w, c.box.h);
                ctx.fillStyle = "rgba(" + glow + "," + (0.95 * fade).toFixed(3) + ")";
                ctx.fillText("$", c.x, y);
                var px = c.x + ctx.measureText("$ ").width;
                var part = c.text.slice(0, shown);
                ctx.fillStyle = "rgba(" + trace + "," + (0.9 * fade).toFixed(3) + ")";
                ctx.fillText(part, px, y);
                if (c.age < c.typing + 0.6 && Math.floor(c.age * 4) % 2 === 0) {   /* curseur qui clignote */
                    ctx.fillRect(px + ctx.measureText(part).width + 1, y - 10, 6, 12);
                }
            });
        }

        function frame(now) {
            raf = null;
            if (!onScreen) { last = 0; return; }
            var dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
            last = now;
            update(dt);
            draw();
            raf = requestAnimationFrame(frame);
        }

        function play() { if (!still && !raf && onScreen) { raf = requestAnimationFrame(frame); } }

        readColors();
        resize();

        if ("ResizeObserver" in window) {
            new ResizeObserver(resize).observe(hero);
        } else {
            window.addEventListener("resize", resize);
        }

        if (still) { return; }

        /* pause quand l'accueil n'est plus a l'ecran */
        if ("IntersectionObserver" in window) {
            new IntersectionObserver(function (entries) {
                onScreen = entries[0].isIntersecting;
                play();
            }).observe(hero);
        }

        play();
    }
})();
