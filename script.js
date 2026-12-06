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
        if (hero && canvas && canvas.getContext) { startTerminal(hero, canvas, reduce); }
        var rotator = makeRotator(document.querySelector(".hero .role-rotator"), reduce);

        /* retour sur l'accueil (ou moins d'animations) : les phrases demarrent tout de suite */
        if (!showYK) { if (rotator) { rotator.start(); } return; }

        var pre = document.getElementById("preloader");
        var arrow = document.querySelector(".scroll-down");
        var jobs = prepareTyping([
            [".hero .name", 60],
            [".hero .role", 35],
            [".hero .hero-text", 28, "words"]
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
            jobs.push({ el: el, layer: layer, speed: item[1], mode: item[2] || "type", done: false, timer: null });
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
            if (job.mode === "words") { revealWords(job, text, next); return; }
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

    /* ---- Paragraphe : les mots apparaissent l'un apres l'autre (fondu, flou, petite montee),
       bien plus vite que la frappe lettre par lettre ---- */
    function revealWords(job, text, next) {
        var words = text.split(" ");
        words.forEach(function (word, i) {
            if (i > 0) { job.layer.appendChild(document.createTextNode(" ")); }
            var span = document.createElement("span");
            span.className = "w";
            span.textContent = word;
            span.style.animationDelay = (i * job.speed) + "ms";
            job.layer.appendChild(span);
        });
        /* a la fin de la derniere animation, le vrai texte reprend sa place */
        job.timer = setTimeout(function () {
            finish(job);
            next();
        }, words.length * job.speed + 500);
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
    /* fond du bandeau : une session de terminal Linux qui s'ecrit et defile */
    function startTerminal(hero, canvas, still) {
        var ctx = canvas.getContext("2d");
        if (!ctx) { return; }
        var PATH = "~";
        /* chaque bloc : une commande et ce qu'elle affiche, avec les couleurs d'un vrai terminal Debian.
           [texte, code] : g vert, G vert gras, B bleu gras, b bleu, c cyan, m magenta, R rouge gras */
        var SESSION = [
            { cmd: "whoami", out: ["jeremy"] },
            { cmd: "uname -a", out: ["Linux srv-debian 6.1.0-28-amd64 #1 SMP PREEMPT_DYNAMIC Debian 6.1.119-1 x86_64 GNU/Linux"] },
            { cmd: "sudo apt update", out: [
                "Hit:1 http://deb.debian.org/debian bookworm InRelease",
                "Hit:2 http://security.debian.org/debian-security bookworm-security InRelease",
                "Reading package lists... Done",
                "All packages are up to date."
            ] },
            { cmd: "ip -c -br a", out: [
                [["lo               ", "c"], ["UNKNOWN        ", ""], ["127.0.0.1/8 ", "m"], ["::1/128", "b"]],
                [["ens33            ", "c"], ["UP             ", "g"], ["192.168.10.5/24 ", "m"], ["fe80::20c:29ff:fe4a:1b2c/64", "b"]]
            ] },
            { cmd: "ping -c 3 192.168.10.1", out: [
                "PING 192.168.10.1 (192.168.10.1) 56(84) bytes of data.",
                "64 bytes from 192.168.10.1: icmp_seq=1 ttl=64 time=0.412 ms",
                "64 bytes from 192.168.10.1: icmp_seq=2 ttl=64 time=0.388 ms",
                "64 bytes from 192.168.10.1: icmp_seq=3 ttl=64 time=0.401 ms",
                "--- 192.168.10.1 ping statistics ---",
                "3 packets transmitted, 3 received, 0% packet loss, time 2003ms"
            ] },
            { cmd: "systemctl status ssh", out: [
                [["\u25cf ", "g"], ["ssh.service - OpenBSD Secure Shell server", ""]],
                [["     Loaded: loaded (/lib/systemd/system/ssh.service; ", ""], ["enabled", "g"], ["; preset: enabled)", ""]],
                [["     Active: ", ""], ["active (running)", "G"], [" since Mon 2026-09-07 08:14:02 CEST", ""]],
                "   Main PID: 642 (sshd)"
            ] },
            { cmd: "df -h /", out: [
                "Filesystem      Size  Used Avail Use% Mounted on",
                "/dev/sda1        30G  6.2G   22G  23% /"
            ] },
            { cmd: "ls -la /etc/ssh", out: [
                [["drwxr-xr-x   4 root root  4096 Sep  7 08:10 ", ""], [".", "B"]],
                [["drwxr-xr-x  92 root root  4096 Sep  7 08:12 ", ""], ["..", "B"]],
                "-rw-r--r--   1 root root  1650 Sep  7 08:10 ssh_config",
                [["drwxr-xr-x   2 root root  4096 Sep  7 08:10 ", ""], ["ssh_config.d", "B"]],
                "-rw-------   1 root root   505 Sep  7 08:10 ssh_host_ed25519_key",
                "-rw-r--r--   1 root root  3223 Sep  7 08:10 sshd_config",
                [["drwxr-xr-x   2 root root  4096 Sep  7 08:10 ", ""], ["sshd_config.d", "B"]]
            ] },
            { cmd: "sudo ufw status", out: [
                "Status: active",
                "To                         Action      From",
                "22/tcp                     ALLOW       192.168.10.0/24",
                "80/tcp                     ALLOW       Anywhere"
            ] },
            { cmd: "ss -tulpn | grep LISTEN", out: [
                [["tcp   ", ""], ["LISTEN", "R"], [" 0  128   0.0.0.0:22    0.0.0.0:*   users:((\"sshd\",pid=642))", ""]],
                [["tcp   ", ""], ["LISTEN", "R"], [" 0  511   0.0.0.0:80    0.0.0.0:*   users:((\"nginx\",pid=811))", ""]]
            ] },
            { cmd: "free -h", out: [
                "               total        used        free      shared  buff/cache   available",
                "Mem:           3.8Gi       612Mi       2.6Gi       1.0Mi       780Mi       3.2Gi",
                "Swap:          975Mi          0B       975Mi"
            ] },
            { cmd: "sudo tail -n 2 /var/log/auth.log", out: [
                "sshd[1934]: Accepted publickey for jeremy from 192.168.10.20 port 51522 ssh2",
                "sshd[1934]: pam_unix(sshd:session): session opened for user jeremy(uid=1000)"
            ] },
            { cmd: "sudo systemctl restart nginx", out: [] },
            { cmd: "dig +short yirmeyah.dev", out: ["185.199.108.153", "185.199.109.153"] },
            { cmd: "cat /etc/hostname", out: ["srv-debian"] }
        ];
        /* palette d'un terminal sur fond noir (les codes en majuscule sont en gras) */
        var ANSI = {
            g: "115, 210, 22", G: "138, 226, 52", B: "114, 159, 207", b: "114, 159, 207",
            c: "52, 226, 226", m: "173, 127, 168", R: "239, 41, 41"
        };
        var HOSTS = ["srv-debian", "srv-web01"];   /* un terminal par serveur sur les grands ecrans */
        var w = 0, h = 0, dpr = 1, size = 13, lh = 21, padX = 24, panes = [];
        var raf = null, onScreen = true, last = 0;
        var col = { user: "8, 120, 191", path: "47, 123, 255", text: "11, 31, 58", out: "70, 96, 127" };

        function readColors() {
            var cs = getComputedStyle(hero);
            function v(name, fb) { return cs.getPropertyValue(name).trim() || fb; }
            col.user = v("--accent2-rgb", col.user);
            col.path = v("--accent-rgb", col.path);
            col.text = v("--term-text-rgb", col.text);
            col.out = v("--term-out-rgb", col.out);
        }

        function rnd(a, b) { return a + Math.random() * (b - a); }

        function newPane(host) {
            return { host: host, user: "jeremy@" + host, lines: [], order: [], prev: -1, block: null,
                state: "wait", timer: 0, typed: 0, outIdx: 0, scroll: 0, blink: 0, x: 0, width: 0 };
        }

        function nextBlock(p) {
            if (!p.order.length) {   /* toutes les commandes passent avant de recommencer, dans le desordre */
                p.order = SESSION.map(function (b, i) { return i; });
                for (var i = p.order.length - 1; i > 0; i--) {
                    var j = Math.floor(Math.random() * (i + 1)), t = p.order[i];
                    p.order[i] = p.order[j]; p.order[j] = t;
                }
                /* pas deux fois la meme commande d'affilee entre deux tours */
                if (p.order[p.order.length - 1] === p.prev) { p.order.unshift(p.order.pop()); }
            }
            p.prev = p.order.pop();
            return SESSION[p.prev];
        }

        function maxLines() { return Math.ceil(h / lh) + 2; }

        function push(p, line) {
            p.lines.push(line);
            p.scroll += lh;   /* le texte remonte d'une ligne, en douceur */
            var keep = maxLines();
            if (p.lines.length > keep) { p.lines.splice(0, p.lines.length - keep); }
        }

        /* le nom du serveur dans les resultats suit celui du terminal */
        function outLine(p, o) {
            var segs = typeof o === "string" ? [[o, ""]] : o;
            return { segs: segs.map(function (s) { return [s[0].replace(/srv-debian/g, p.host), s[1]]; }) };
        }

        /* fait avancer la session ; renvoie le temps d'attente avant l'etape suivante */
        function step(p) {
            if (p.state === "wait") {
                p.block = nextBlock(p); p.typed = 0; p.state = "type";
                return rnd(0.05, 0.12);
            }
            if (p.state === "type") {
                p.typed++;
                if (p.typed >= p.block.cmd.length) { p.state = "enter"; return rnd(0.3, 0.6); }
                return Math.random() < 0.1 ? rnd(0.15, 0.3) : rnd(0.035, 0.09);
            }
            if (p.state === "enter") {
                push(p, { prompt: true, cmd: p.block.cmd });
                p.outIdx = 0; p.typed = 0; p.state = "out";
                return rnd(0.08, 0.2);
            }
            if (p.state === "out") {
                if (p.outIdx < p.block.out.length) { push(p, outLine(p, p.block.out[p.outIdx++])); return rnd(0.03, 0.09); }
                p.state = "wait";
                return rnd(0.8, 1.6);
            }
            return 0.5;
        }

        /* au depart, l'ecran est deja rempli de commandes completes (avec leurs resultats) */
        function fill(p) {
            p.lines = []; p.state = "wait";
            var guard = 0;
            while (guard++ < 1000 && (p.lines.length < maxLines() - 1 || p.state !== "wait")) {
                if (p.state === "type") { p.typed = p.block.cmd.length; p.state = "enter"; }
                step(p);
            }
            p.block = nextBlock(p); p.typed = still ? p.block.cmd.length : 0; p.state = "type";
            p.scroll = 0;
            p.timer = rnd(0.2, 1.2);   /* les terminaux ne tapent pas en meme temps */
        }

        function resize() {
            var nw = hero.clientWidth, nh = hero.clientHeight;
            if (Math.abs(nw - w) < 2 && Math.abs(nh - h) < 2) { return; }
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            var oldH = h;
            w = nw; h = nh;
            size = w < 700 ? 11 : 13;
            lh = Math.round(size * 1.6);
            padX = w < 700 ? 12 : 24;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var n = w >= 1100 ? 2 : 1;
            var rebuild = still || panes.length !== n || h > oldH + 2;
            if (rebuild) { panes = []; for (var i = 0; i < n; i++) { panes.push(newPane(HOSTS[i])); } }
            panes.forEach(function (p, i) {
                p.width = w / n; p.x = i * p.width;
                if (rebuild) { fill(p); }
            });
            if (still) { draw(); }
        }

        function font(bold) {
            ctx.font = (bold ? "700 " : "400 ") + size + "px 'JetBrains Mono', ui-monospace, monospace";
        }

        /* segment colore : plus lumineux que le texte normal, en gras si le code est en majuscule */
        function drawSegs(segs, x, y, alpha) {
            segs.forEach(function (s) {
                var c = ANSI[s[1]];
                var bold = !!c && s[1] === s[1].toUpperCase();
                if (bold) { font(true); }
                ctx.fillStyle = "rgba(" + (c || col.out) + "," + (c ? Math.min(1, alpha * 1.7) : alpha).toFixed(3) + ")";
                ctx.fillText(s[0], x, y);
                x += ctx.measureText(s[0]).width;
                if (bold) { font(false); }
            });
            return x;
        }

        /* invite Debian par defaut : utilisateur@machine en vert gras, dossier en bleu gras */
        function drawPrompt(user, cmd, x, y) {
            font(true);
            ctx.fillStyle = "rgba(" + ANSI.G + ",0.9)";
            ctx.fillText(user, x, y); x += ctx.measureText(user).width;
            font(false);
            ctx.fillStyle = "rgba(" + col.text + ",0.8)";
            ctx.fillText(":", x, y); x += ctx.measureText(":").width;
            font(true);
            ctx.fillStyle = "rgba(" + ANSI.B + ",0.9)";
            ctx.fillText(PATH, x, y); x += ctx.measureText(PATH).width;
            font(false);
            ctx.fillStyle = "rgba(" + col.text + ",0.8)";
            ctx.fillText("$ ", x, y); x += ctx.measureText("$ ").width;
            ctx.fillText(cmd, x, y);
            return x + ctx.measureText(cmd).width;
        }

        function drawPane(p) {
            var x0 = p.x + padX;
            ctx.save();
            ctx.beginPath();
            ctx.rect(p.x, 0, p.width - 12, h);   /* les lignes trop longues sont coupees au bord du terminal */
            ctx.clip();
            /* la ligne en cours (invite + commande tapee) est en bas, au-dessus de la marge */
            var y = h - lh * 1.5 + p.scroll;
            if (p.state === "wait" || p.state === "type") {
                var cur = p.block ? p.block.cmd.slice(0, p.state === "type" ? p.typed : 0) : "";
                var end = drawPrompt(p.user, cur, x0, y);
                if (still || Math.floor(p.blink * 2) % 2 === 0) {   /* curseur bloc qui clignote */
                    ctx.fillStyle = "rgba(" + col.text + ",0.55)";
                    ctx.fillRect(end + 1, y - size + 1, Math.round(size * 0.6), size + 2);
                }
            }
            for (var i = p.lines.length - 1; i >= 0; i--) {
                y -= lh;
                if (y < -lh) { break; }
                var l = p.lines[i];
                if (l.prompt) { drawPrompt(p.user, l.cmd, x0, y); }
                else { drawSegs(l.segs, x0, y, 0.5); }
            }
            ctx.restore();
        }

        function draw() {
            ctx.clearRect(0, 0, w, h);
            font(false);
            ctx.textBaseline = "alphabetic";
            ctx.globalAlpha = w < 700 ? 0.5 : 1;   /* plus discret sur telephone, ou le texte passe par-dessus */
            panes.forEach(drawPane);
            /* separation entre deux terminaux, comme dans tmux, effacee au centre derriere le texte */
            for (var i = 1; i < panes.length; i++) {
                var g = ctx.createLinearGradient(0, 0, 0, h);
                g.addColorStop(0, "rgba(" + col.user + ",0.16)");
                g.addColorStop(0.2, "rgba(" + col.user + ",0)");
                g.addColorStop(0.8, "rgba(" + col.user + ",0)");
                g.addColorStop(1, "rgba(" + col.user + ",0.16)");
                ctx.fillStyle = g;
                ctx.fillRect(Math.round(panes[i].x) - 1, 0, 1, h);
            }
            ctx.globalAlpha = 1;
        }

        function frame(now) {
            raf = null;
            if (!onScreen) { last = 0; return; }
            var dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016;
            last = now;
            panes.forEach(function (p) {
                p.blink += dt;
                p.timer -= dt;
                var guard = 0;
                while (p.timer <= 0 && guard++ < 20) {
                    var was = p.state;
                    p.timer += step(p);
                    if (was === "type" && p.state === "type") { p.blink = 0; }   /* curseur fixe pendant la frappe */
                }
                p.scroll = p.scroll * Math.pow(0.0001, dt);   /* defilement amorti */
                if (p.scroll < 0.3) { p.scroll = 0; }
            });
            draw();
            raf = requestAnimationFrame(frame);
        }

        function play() { if (!still && !raf && onScreen) { raf = requestAnimationFrame(frame); } }

        readColors();
        resize();
        /* redessine quand la police du terminal est chargee */
        if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { if (still) { draw(); } }); }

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
