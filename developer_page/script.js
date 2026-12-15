document.addEventListener("DOMContentLoaded", () => {
	const hint = document.querySelector(".hero__scroll-hint");
	if (!hint) return;

	hint.addEventListener("click", () => {
		window.scrollTo({ top: window.innerHeight, behavior: "smooth" });
	});

	const canvas = document.getElementById("topo");
	const ctx = canvas.getContext("2d");
	let W, H, cols, rows, field;

	const CONFIG = {
		lineColor: [30, 210, 90],
		lineAlpha: 0.28,
		lineWidth: 1.1,
		levels: 9,
		cell: 14,
		scale: 0.0016,
		speed: 0.00001
	};

	function resize() {
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		W = window.innerWidth;
		H = window.innerHeight;
		canvas.width = W * dpr;
		canvas.height = H * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		cols = Math.ceil(W / CONFIG.cell) + 2;
		rows = Math.ceil(H / CONFIG.cell) + 2;
		field = new Float32Array(cols * rows);
	}

	function noise(x, y, t) {
		return (
			Math.sin(x * 1.00 + t * 1.3 + Math.sin(y * 0.7 + t)) * 0.55 +
			Math.sin(y * 1.20 - t * 1.1 + Math.cos(x * 0.8 - t * 0.7)) * 0.45 +
			Math.sin((x + y) * 0.65 + t * 0.9) * 0.35 +
			Math.cos((x - y) * 0.45 - t * 0.6 + Math.sin(x * 0.3)) * 0.30
		);
	}

	function buildField(t) {
		const s = CONFIG.scale * CONFIG.cell * 6;
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				field[j * cols + i] = noise(i * s, j * s, t);
			}
		}
	}

	function drawLevel(level) {
		const c = CONFIG.cell;
		const lerp = (a, b) => (level - a) / (b - a);
		ctx.beginPath();
		for (let j = 0; j < rows - 1; j++) {
			for (let i = 0; i < cols - 1; i++) {
				const a = field[j * cols + i];
				const b = field[j * cols + i + 1];
				const d = field[(j + 1) * cols + i];
				const e = field[(j + 1) * cols + i + 1];

				let idx = 0;
				if (a > level) idx |= 8;
				if (b > level) idx |= 4;
				if (e > level) idx |= 2;
				if (d > level) idx |= 1;
				if (idx === 0 || idx === 15) continue;

				const x = i * c, y = j * c;
				const top = [x + lerp(a, b) * c, y];
				const right = [x + c, y + lerp(b, e) * c];
				const bottom = [x + lerp(d, e) * c, y + c];
				const left = [x, y + lerp(a, d) * c];

				const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };

				switch (idx) {
					case 1: case 14: seg(left, bottom); break;
					case 2: case 13: seg(bottom, right); break;
					case 3: case 12: seg(left, right); break;
					case 4: case 11: seg(top, right); break;
					case 5: seg(top, left); seg(bottom, right); break;
					case 6: case 9: seg(top, bottom); break;
					case 7: case 8: seg(top, left); break;
					case 10: seg(top, right); seg(left, bottom); break;
				}
			}
		}
		ctx.stroke();
	}

	const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	function frame(now) {
		const t = now * CONFIG.speed * 60;
		ctx.clearRect(0, 0, W, H);
		ctx.fillStyle = "#040404";
		ctx.fillRect(0, 0, W, H);

		buildField(t);

		const [r, g, b] = CONFIG.lineColor;
		ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${CONFIG.lineAlpha})`;
		ctx.lineWidth = CONFIG.lineWidth;
		ctx.lineJoin = "round";
		ctx.lineCap = "round";

		for (let k = 0; k < CONFIG.levels; k++) {
			const level = -1.1 + (2.2 * (k + 0.5)) / CONFIG.levels;
			drawLevel(level);
		}
		if (!reduceMotion) requestAnimationFrame(frame);
	}

	window.addEventListener("resize", resize);
	resize();

	requestAnimationFrame(frame);
});
