(function () {
    var KEY = "theme";
    var root = document.documentElement;
    try {
        var saved = localStorage.getItem(KEY);
        if (saved === "light" || saved === "dark") { root.setAttribute("data-theme", saved); }
    } catch (e) {}

    document.addEventListener("DOMContentLoaded", function () {
        var btn = document.getElementById("theme-btn");
        if (!btn) { return; }

        function current() { return root.getAttribute("data-theme") || "dark"; }

        function refresh() {
            var dark = current() === "dark";
            btn.textContent = dark ? "\u2600" : "\u263E";
            var label = dark ? "Passer au thème clair" : "Passer au thème sombre";
            btn.setAttribute("aria-label", window.i18n ? window.i18n.t(label) : label);
            var meta = document.querySelector('meta[name="theme-color"]');
            if (meta) { meta.setAttribute("content", dark ? "#2c3786" : "#f4f5ff"); }
        }

        btn.addEventListener("click", function () {
            var next = current() === "dark" ? "light" : "dark";
            root.setAttribute("data-theme", next);
            try { localStorage.setItem(KEY, next); } catch (e) {}
            refresh();
        });

        refresh();
        document.addEventListener("langchange", refresh);
    });
})();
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
/* Demarrage de l'accueil : ecran YK (~4,5 s, seulement a la premiere arrivee
   de la visite), reseau de particules, texte tape lettre par lettre,
   puis fleche vers les competences */
(function () {
    var root = document.documentElement;
    if (!root.classList.contains("page-home")) { return; }

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var INTRO_MS = 4500;   /* duree de l'ecran YK avant son effacement */
    var FADE_MS = 600;     /* duree de l'effacement */
    var SEEN_KEY = "introYK";

    /* ecran YK deja vu pendant cette visite (meme onglet) : on ne le remontre pas */
    var seen = false;
    try {
        seen = sessionStorage.getItem(SEEN_KEY) === "1";
        sessionStorage.setItem(SEEN_KEY, "1");
    } catch (e) {}
    var showYK = !reduce && !seen;

    /* ajoute tout de suite (script charge dans <head>) pour que l'ecran YK
       couvre la page des le premier affichage ; sans JavaScript il reste cache */
    if (!reduce) { root.classList.add("intro"); }
    if (showYK) { root.classList.add("intro-yk", "intro-running"); }

    document.addEventListener("DOMContentLoaded", function () {
        var hero = document.querySelector(".hero");
        var canvas = document.querySelector(".hero-particles");
        if (hero && canvas && canvas.getContext) { startParticles(hero, canvas, reduce); }
        if (reduce) { return; }

        var pre = document.getElementById("preloader");
        var arrow = document.querySelector(".scroll-down");
        var jobs = prepareTyping([
            [".hero .name", 60],
            [".hero .role", 35],
            [".hero .hero-text", 14]
        ]);
        function startPage() {
            runTyping(jobs);
            setTimeout(function () { if (arrow) { arrow.classList.add("is-visible"); } }, 700);
        }

        /* retour sur l'accueil pendant la visite : pas d'ecran YK, la frappe commence tout de suite */
        if (!showYK) { startPage(); return; }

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

    /* ---- Reseau de particules dans le fond de l'accueil ---- */
    function startParticles(hero, canvas, still) {
        var ctx = canvas.getContext("2d");
        if (!ctx) { return; }
        var LINK = 140;        /* distance max pour relier deux points */
        var REPULSE = 120;     /* rayon autour du curseur */
        var pts = [], w = 0, h = 0, raf = null, onScreen = true;
        var mouse = { x: -9999, y: -9999 };
        var dot = "", line = "";

        function readColors() {
            var cs = getComputedStyle(root);
            dot = cs.getPropertyValue("--cyan-rgb").trim() || "79, 216, 255";
            line = cs.getPropertyValue("--accent-rgb").trim() || "138, 107, 255";
        }

        function newPoint() {
            var a = Math.random() * Math.PI * 2;
            var s = 0.2 + Math.random() * 0.45;
            return { x: Math.random() * w, y: Math.random() * h, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1 + Math.random() * 1.8 };
        }

        function resize() {
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = hero.clientWidth;
            h = hero.clientHeight;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var n = Math.round(Math.max(30, Math.min(120, (w * h) / 9500)));
            while (pts.length < n) { pts.push(newPoint()); }
            pts.length = n;
            pts.forEach(function (p) { p.x = Math.min(p.x, w); p.y = Math.min(p.y, h); });
            if (still) { draw(); }
        }

        function move() {
            pts.forEach(function (p) {
                var dx = p.x - mouse.x, dy = p.y - mouse.y;
                var d = Math.sqrt(dx * dx + dy * dy);
                if (d > 0 && d < REPULSE) {
                    var f = (REPULSE - d) / REPULSE * 3;
                    p.x += dx / d * f;
                    p.y += dy / d * f;
                }
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < -10) { p.x = w + 10; } else if (p.x > w + 10) { p.x = -10; }
                if (p.y < -10) { p.y = h + 10; } else if (p.y > h + 10) { p.y = -10; }
            });
        }

        function draw() {
            ctx.clearRect(0, 0, w, h);
            ctx.lineWidth = 1;
            for (var i = 0; i < pts.length; i++) {
                for (var j = i + 1; j < pts.length; j++) {
                    var dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y;
                    var d2 = dx * dx + dy * dy;
                    if (d2 < LINK * LINK) {
                        ctx.strokeStyle = "rgba(" + line + "," + ((1 - Math.sqrt(d2) / LINK) * 0.45).toFixed(3) + ")";
                        ctx.beginPath();
                        ctx.moveTo(pts[i].x, pts[i].y);
                        ctx.lineTo(pts[j].x, pts[j].y);
                        ctx.stroke();
                    }
                }
            }
            ctx.fillStyle = "rgba(" + dot + ",0.75)";
            pts.forEach(function (p) {
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        function frame() {
            raf = null;
            if (!onScreen) { return; }
            move();
            draw();
            raf = requestAnimationFrame(frame);
        }

        function play() { if (!still && !raf && onScreen) { raf = requestAnimationFrame(frame); } }

        readColors();
        resize();

        /* couleurs du theme clair / sombre */
        if ("MutationObserver" in window) {
            new MutationObserver(function () { readColors(); if (still) { draw(); } })
                .observe(root, { attributes: true, attributeFilter: ["data-theme"] });
        }

        if ("ResizeObserver" in window) {
            new ResizeObserver(resize).observe(hero);
        } else {
            window.addEventListener("resize", resize);
        }

        if (still) { return; }

        /* les points s'ecartent du curseur */
        hero.addEventListener("pointermove", function (e) {
            var r = canvas.getBoundingClientRect();
            mouse.x = e.clientX - r.left;
            mouse.y = e.clientY - r.top;
        });
        hero.addEventListener("pointerleave", function () { mouse.x = mouse.y = -9999; });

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