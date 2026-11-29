const HOBBIES = [
  {
    icon: "fas fa-bolt",
    title: "Blueboard systems",
    chapter: "onewheel",
    description: "Designing electric motion products, rideable systems, and the firmware-plus-hardware pieces that make them usable.",
    tag: "Builder"
  },
  {
    icon: "fas fa-plane",
    title: "Glider flying",
    chapter: "glider",
    description: "Glider time sharpens planning, situational awareness, and fast decisions under changing conditions.",
    tag: "Pilot"
  },
  {
    icon: "fas fa-motorcycle",
    title: "Surron and e-bikes",
    chapter: "surron",
    description: "Tuning, maintaining, and iterating on electric bikes with the same mindset used on technical products.",
    tag: "Rideables"
  },
  {
    icon: "fas fa-snowboarding",
    title: "Snowboarding",
    chapter: "snowboard",
    description: "Cold-weather edge control, fast terrain reading, and another reason to spend time outside of code.",
    tag: "Snow"
  },
  {
    icon: "fas fa-dumbbell",
    title: "Exercise and lifting",
    chapter: "exercise",
    description: "Strength work and consistency off the keyboard to keep the rest of the stack sustainable.",
    tag: "Training"
  },
  {
    icon: "fas fa-laptop-code",
    title: "Coding beyond work",
    chapter: "coding",
    description: "Production backend by day, side projects, automation, and experiments whenever there is room for another idea.",
    tag: "Engineer"
  }
];

// Every gallery is listed explicitly. (GitHub Pages has no directory listing,
// so discovering files at runtime only ever worked on a local dev server.)
const CURATED_GALLERIES = {
  glider: [
    {
      src: "images/glider_9b035380755aae15dd2183bedb6d967d_336235.89999992255_1773847784943.jpg",
      title: "Glider day",
      description: "Field day moments and airframe prep before getting airborne."
    },
    {
      src: "images/glider_c38b39c283c8194c12cad330375c5688_2206637.766666512_1773848033911.jpg",
      title: "Negev soaring",
      description: "Wide sky, long lines, and the kind of quiet that only gliding gives you."
    },
    {
      src: "images/glider_IMG20251128111432.jpg",
      title: "Flight log memory",
      description: "A grounded snapshot from the glider side of life."
    }
  ],
  surron: [
    {
      src: "images/surron_build_FB_IMG_1768138483116.jpg",
      title: "Kitchen labs",
      description: "Kitchen labs old days."
    },
    {
      src: "images/surron_build_IMG_20260213_113209.jpg",
      title: "Controller fitment",
      description: "Configuring controller of the e-bike."
    },
    {
      src: "images/surron_build_IMG-20251101-WA0071(1).jpg",
      title: "Front fork calibration",
      description: "Calibrating front suspension forks."
    },
    {
      src: "images/surron_build_IMG20260209105514.jpg",
      title: "Controller adapter print",
      description: "3D printing mount adapter for the controller."
    },
    {
      src: "images/surron_IMG-20250918-WA0086.jpg",
      title: "DIY wiring",
      description: "Some diy."
    },
    {
      src: "images/surron_IMG20250828183413.jpg",
      title: "DIY assembly",
      description: "More diy."
    },
  ],
  setup: [
    {
      src: "images/setup_qkd_IMG20260107104420.jpg",
      title: "QKD setup",
      description: "QKD setup with custom pcbs and solidrun lx2160a boards."
    },
    {
      src: "images/setup_nxp_lx2160a_IMG_20250713_162927.jpg",
      title: "SolidRun platform",
      description: "Bench work around networking and compute hardware beyond the laptop."
    },
    {
      src: "images/setup_rpi5_n_jetson_IMG20260318204456.jpg",
      title: "Raspberry Pi and Jetson",
      description: "Mixed-platform setup for prototyping, testing, and integration work."
    },
    {
      src: "images/setup_2jetsons_pi_zero_IMG20260318204744.jpg",
      title: "Dual Jetson bench",
      description: "Embedded compute setup with more than one board in the loop."
    }
  ],
  stash: [
    {
      src: "images/stash_FB_IMG_1768478697049.jpg",
      title: "Ultra Bee ski bike",
      description: "Surron Ultra Bee Electric Ski Bike."
    },
    {
      src: "images/stash_IMG-20250804-WA0055.jpg",
      title: "Two EUCs",
      description: "Two EUC (electric unicycles)."
    },
    {
      src: "images/stash_IMG-20250804-WA0056.jpg",
      title: "Two Onewheels",
      description: "Two onewheels."
    },
    {
      src: "images/stash_IMG-20250807-WA0031.jpeg",
      title: "Electric skateboards",
      description: "Three electric skateboards."
    },
    {
      src: "images/stash_IMG-20250822-WA0030.jpeg",
      title: "Engined motorcycles",
      description: "Two engined motorcycles."
    },
    {
      src: "images/stash_IMG-20250822-WA0131.jpeg",
      title: "Electric scooter",
      description: "Electric Scooter MiaDynamics."
    },
    {
      src: "images/stash_IMG20260130110701.jpg",
      title: "First option",
      description: "Upgraded Surron Light bee (my first option)."
    },
    {
      src: "images/stash_IMG20250930075650.jpg",
      title: "Third option",
      description: "Stock Surron Light bee (Third option of mine)."
    },
    {
      src: "images/stash_IMG-20260214-WA0031.jpeg",
      title: "Second option",
      description: "Surron Light bee Semi upgraded (my second option)."
    }
  ]
};

const GALLERY_BEHAVIOR = {
  surron: {
    pinFirst: true,
    shuffleRest: true
  },
  stash: {
    shuffleAll: true
  }
};

const INSTA360_CAPTURES = [
  {
    key: "ride",
    title: "Ride with riders",
    url: "https://cloud-fra.insta360.com/share/fra/31667u5N4q7s6F175534911488/player",
    assetId: "20251107_093920_00_009_174612777_367555955656757248"
  },
  {
    key: "flights",
    title: "First flights",
    url: "https://cloud-fra.insta360.com/share/fra/366o7L5k4Z8x4C3S6116930560/player",
    assetId: "20251205_131323_00_005_175358791_367557918624583680",
    posterAssetId: "20260207_162947_00_020_175807110_367558950641467392"
  },
  {
    key: "snow",
    title: "Snowboard in a storm",
    url: "https://cloud-fra.insta360.com/share/fra/3u6J785M4H8s8A2t2617849856/player",
    assetId: "20260101_163339_00_014_175528759_367558286456655872"
  },
  {
    key: "forest",
    title: "Forest vibes",
    url: "https://cloud-fra.insta360.com/share/fra/3Z6p78574I9u2v4y2706755584/player",
    assetId: "20260207_162947_00_020_175807110_367558950641467392",
    posterAssetId: "20251205_131323_00_005_175358791_367557918624583680"
  },
  {
    key: "flight",
    title: "Flight mode",
    url: "https://cloud-fra.insta360.com/share/fra/3b6b7G5W4b964j1b4669025280/player",
    assetId: "20260220_140516_00_002_180437684_367560589880328192"
  }
].map((capture) => ({
  ...capture,
  poster: `images/insta360_preview_IMG_${capture.posterAssetId ?? capture.assetId}.jpg`,
  // Optional inline clip: add e.g. `video: "videos/insta360/ride.mp4"` to a
  // capture above once the file exists. Nothing is probed at runtime, so a
  // missing clip never costs a request (see videos/insta360/README.md).
  preview: capture.video ? { type: capture.video.endsWith(".gif") ? "image" : "video", src: capture.video } : null
}));

document.addEventListener("DOMContentLoaded", () => {
  initAOS();
  updateDerivedMetrics();
  renderHobbies();
  bindRailControls();
  renderGalleries();
  renderInstaCaptures();
  initMobileFooter();
  initScrollProgress();
  initScrollSpy();
  initSkillReveal();
  initDragScroll();
  initLightbox();
  initPortfolioTilt();
});

function updateDerivedMetrics() {
  document.querySelectorAll("[data-start-year]").forEach((element) => {
    const startYear = Number(element.dataset.startYear);
    const currentYear = new Date().getFullYear();
    if (!Number.isFinite(startYear) || !Number.isFinite(currentYear) || currentYear < startYear) {
      return;
    }

    element.textContent = `${currentYear - startYear + 1}+`;
  });
}

function initAOS() {
  if (!window.AOS) {
    return;
  }

  window.AOS.init({
    anchorPlacement: "top-left",
    duration: 900,
    once: true
  });
}

function renderHobbies() {
  const container = document.getElementById("hobby-strip");
  if (!container) {
    return;
  }

  container.innerHTML = HOBBIES.map((hobby) => `
    <article class="hobby-card">
      <span class="hobby-card__icon"><i class="${hobby.icon}"></i></span>
      <h3>${hobby.title}</h3>
      <p>${hobby.description}</p>
      <div class="hobby-card__footer">
        <span class="hobby-card__tag">${hobby.tag}</span>
        ${hobby.chapter ? `<button class="hobby-card__watch" type="button" data-watch-chapter="${hobby.chapter}"><i class="fas fa-cube" aria-hidden="true"></i> Watch in 3D</button>` : ""}
      </div>
    </article>
  `).join("");

  // Jump to the matching chapter of the 3D hero.
  container.addEventListener("click", (event) => {
    const button = event.target.closest("[data-watch-chapter]");
    if (!button) {
      return;
    }
    document.getElementById("hero")?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.dispatchEvent(new CustomEvent("hero:chapter", { detail: button.dataset.watchChapter }));
  });
}

function renderInstaCaptures() {
  const container = document.getElementById("insta-grid");
  if (!container) {
    return;
  }

  container.innerHTML = INSTA360_CAPTURES.map((capture) => createInstaCard(capture, capture.preview)).join("");
  bindInstaPreviewPlayback(container);
}

function createInstaCard(capture, preview) {
  const modifierClass = `insta-card--${capture.key}`;
  const previewMarkup = (preview || capture.poster)
    ? `
      <button
        class="insta-card__frame insta-card__launch"
        type="button"
        data-preview-type="${preview ? preview.type : "external"}"
        data-preview-src="${preview ? preview.src : ""}"
        data-fallback-url="${capture.url}"
        aria-label="${preview ? `Play ${capture.title} preview` : `Open ${capture.title} in Insta360`}"
      >
        ${capture.poster ? `
          <img
            class="insta-card__poster-image"
            src="${capture.poster}"
            alt="${capture.title} preview image"
            loading="lazy"
            decoding="async"
            fetchpriority="low"
          >
        ` : ""}
        <span class="insta-card__play"><i class="fas fa-play"></i></span>
        <span class="insta-card__label">Play preview</span>
      </button>
    `
    : `
      <div class="insta-card__frame insta-card__placeholder" aria-label="Inline preview unavailable until a local preview file is added">
        <span class="insta-card__placeholder-title">Inline preview not added yet</span>
        <span class="insta-card__label">Add local MP4 or GIF</span>
      </div>
    `;

  const statusMarkup = preview
    ? `<span class="insta-card__meta">Local preview ready</span>`
    : capture.poster
      ? `<span class="insta-card__meta">Poster preview ready. Opens Insta360 when no local video is available.</span>`
      : `<span class="insta-card__meta">Add local preview to enable inline playback</span>`;

  return `
    <article class="insta-card ${modifierClass}">
      ${previewMarkup}
      <div class="insta-card__body">
        <h4>${capture.title}</h4>
        ${statusMarkup}
        <a href="${capture.url}" target="_blank" rel="noopener noreferrer">Open in Insta360</a>
      </div>
    </article>
  `;
}

function bindInstaPreviewPlayback(container) {
  container.querySelectorAll("[data-preview-src], [data-preview-type='external']").forEach((button) => {
    button.addEventListener("click", () => {
      const previewType = button.dataset.previewType;
      const previewSrc = button.dataset.previewSrc;
      const fallbackUrl = button.dataset.fallbackUrl;
      const card = button.closest(".insta-card");
      if (!previewType) {
        return;
      }

      if (previewType === "external") {
        if (fallbackUrl) {
          window.open(fallbackUrl, "_blank", "noopener,noreferrer");
        }
        return;
      }

      if (!previewSrc) {
        return;
      }

      if (previewType === "image") {
        button.outerHTML = `
          <div class="insta-card__frame insta-card__media">
            <img src="${previewSrc}" alt="Animated preview" loading="lazy">
          </div>
        `;
        return;
      }

      if (previewType === "iframe") {
        button.outerHTML = `
          <div class="insta-card__frame insta-card__media">
            <iframe
              src="${previewSrc}"
              title="Inline preview"
              allow="autoplay; fullscreen; picture-in-picture"
              allowfullscreen
            ></iframe>
          </div>
        `;
        return;
      }

      button.outerHTML = `
        <div class="insta-card__frame insta-card__media">
          <video class="insta-card__inline-video" controls autoplay muted loop playsinline preload="metadata" data-fallback-url="${fallbackUrl || ""}">
            <source src="${previewSrc}">
          </video>
        </div>
      `;

      const insertedVideo = card ? card.querySelector(".insta-card__inline-video") : null;
      if (!insertedVideo) {
        return;
      }

      let settled = false;
      const openFallback = () => {
        if (settled) {
          return;
        }
        settled = true;
        if (fallbackUrl) {
          window.open(fallbackUrl, "_blank", "noopener,noreferrer");
        }
      };

      const success = () => {
        settled = true;
      };

      insertedVideo.addEventListener("loadeddata", () => {
        success();
      }, { once: true });
      insertedVideo.addEventListener("canplay", () => {
        success();
      }, { once: true });
      insertedVideo.addEventListener("error", () => {
        openFallback();
      }, { once: true });

      window.requestAnimationFrame(() => {
        const playAttempt = insertedVideo.play();
        if (playAttempt && typeof playAttempt.catch === "function") {
          playAttempt.catch(() => {});
        }
      });
    }, { once: true });
  });
}

function renderGalleries() {
  document.querySelectorAll("[data-gallery]").forEach((rail) => {
    const items = arrangeGalleryItems(rail.dataset.gallery, CURATED_GALLERIES[rail.dataset.gallery] || []);
    rail.innerHTML = items.map((item) => `
      <article class="media-card">
        <img class="media-card__image" src="${item.src}" alt="${item.title}" loading="lazy" decoding="async"
             fetchpriority="low" tabindex="0" role="button" aria-label="Open photo: ${item.title}">
        <div class="media-card__body">
          <h4>${item.title}</h4>
          <p>${item.description}</p>
        </div>
      </article>
    `).join("");
  });
}

function arrangeGalleryItems(key, items) {
  const copies = items.map((item) => ({ ...item }));
  const behavior = GALLERY_BEHAVIOR[key];
  if (!behavior) {
    return copies;
  }

  if (behavior.pinFirst && behavior.shuffleRest && copies.length > 1) {
    const [first, ...rest] = copies;
    return [first, ...shuffleItems(rest)];
  }

  if (behavior.shuffleAll) {
    return shuffleItems(copies);
  }

  return copies;
}

function shuffleItems(items) {
  const copies = [...items];
  for (let index = copies.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copies[index], copies[randomIndex]] = [copies[randomIndex], copies[index]];
  }

  return copies;
}

function bindRailControls() {
  document.querySelectorAll("[data-scroll-target]").forEach((button) => {
    button.addEventListener("click", () => {
      const rail = document.getElementById(button.dataset.scrollTarget);
      if (!rail) {
        return;
      }

      const direction = button.dataset.scrollDirection === "prev" ? -1 : 1;
      rail.scrollBy({
        left: direction * rail.clientWidth * 0.82,
        behavior: "smooth"
      });
    });
  });
}

function initMobileFooter() {
  const footer = document.querySelector(".site-footer");
  if (!footer) {
    return;
  }

  const mediaQuery = window.matchMedia("(max-width: 767px)");
  let lastScrollY = window.scrollY;

  function updateFooterVisibility() {
    const isMobile = mediaQuery.matches;
    document.body.classList.toggle("has-mobile-footer", isMobile);

    if (!isMobile) {
      document.body.classList.remove("mobile-footer-hidden");
      lastScrollY = window.scrollY;
      return;
    }

    const currentScrollY = window.scrollY;
    const nearTop = currentScrollY < 96;
    const nearBottom = window.innerHeight + currentScrollY >= document.documentElement.scrollHeight - 32;
    const scrollingDown = currentScrollY > lastScrollY + 8;
    const scrollingUp = currentScrollY < lastScrollY - 8;

    if (nearTop || nearBottom || scrollingUp) {
      document.body.classList.remove("mobile-footer-hidden");
    } else if (scrollingDown) {
      document.body.classList.add("mobile-footer-hidden");
    }

    lastScrollY = currentScrollY;
  }

  window.addEventListener("scroll", updateFooterVisibility, { passive: true });
  window.addEventListener("resize", updateFooterVisibility);
  updateFooterVisibility();
}

/* ------------------------------------------------------------------------ */
/* Site interactivity                                                        */
/* ------------------------------------------------------------------------ */

function initScrollProgress() {
  const bar = document.getElementById("scroll-progress");
  if (!bar) {
    return;
  }
  const update = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    const ratio = max > 0 ? window.scrollY / max : 0;
    bar.style.transform = `scaleX(${Math.min(1, Math.max(0, ratio))})`;
  };
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
}

function initScrollSpy() {
  const links = Array.from(document.querySelectorAll(".site-nav__link"));
  if (!links.length) {
    return;
  }
  const map = new Map();
  links.forEach((link) => {
    const id = link.getAttribute("href").replace("#", "");
    const section = document.getElementById(id) || document.querySelector(`[id="${id}"]`);
    if (section) {
      map.set(section, link);
    }
  });
  if (!map.size) {
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const link = map.get(entry.target);
      if (!link) {
        return;
      }
      if (entry.isIntersecting) {
        links.forEach((other) => other.classList.remove("is-active"));
        link.classList.add("is-active");
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
  map.forEach((_link, section) => observer.observe(section));
}

function initSkillReveal() {
  const bars = Array.from(document.querySelectorAll(".progress-bar"));
  if (!bars.length) {
    return;
  }
  bars.forEach((bar) => {
    bar.dataset.target = bar.style.width || "0%";
    bar.style.width = "0%";
  });
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const bar = entry.target;
        requestAnimationFrame(() => {
          bar.style.width = bar.dataset.target;
        });
        observer.unobserve(bar);
      }
    });
  }, { threshold: 0.35 });
  bars.forEach((bar) => observer.observe(bar));
}

function initDragScroll() {
  document.querySelectorAll(".media-rail, .hobby-strip").forEach((rail) => {
    let down = false;
    let dragging = false;
    let startX = 0;
    let startScroll = 0;
    let pointerId = null;

    rail.addEventListener("pointerdown", (event) => {
      // Touch and pen scroll natively; only mice need help.
      if (event.pointerType !== "mouse" || event.button !== 0 || event.target.closest("a, button")) {
        return;
      }
      down = true;
      dragging = false;
      startX = event.clientX;
      startScroll = rail.scrollLeft;
      pointerId = event.pointerId;
    });
    rail.addEventListener("pointermove", (event) => {
      if (!down) {
        return;
      }
      const delta = event.clientX - startX;
      if (!dragging && Math.abs(delta) > 6) {
        dragging = true;
        rail.setPointerCapture(pointerId);
        rail.classList.add("is-dragging");
      }
      if (dragging) {
        rail.scrollLeft = startScroll - delta;
      }
    });
    const release = () => {
      down = false;
      rail.classList.remove("is-dragging");
    };
    rail.addEventListener("pointerup", release);
    rail.addEventListener("pointercancel", release);
    // Swallow the click that ends a drag so it doesn't open the lightbox.
    rail.addEventListener("click", (event) => {
      if (dragging) {
        event.preventDefault();
        event.stopPropagation();
        dragging = false;
      }
    }, true);
  });
}

function initLightbox() {
  const lightbox = document.getElementById("lightbox");
  if (!lightbox) {
    return;
  }
  const image = lightbox.querySelector(".lightbox__image");
  const caption = lightbox.querySelector(".lightbox__caption");
  const closeBtn = lightbox.querySelector(".lightbox__close");
  const prevBtn = lightbox.querySelector(".lightbox__nav--prev");
  const nextBtn = lightbox.querySelector(".lightbox__nav--next");

  let group = [];
  let index = 0;

  function show(i) {
    index = (i + group.length) % group.length;
    const item = group[index];
    image.src = item.src;
    image.alt = item.alt;
    caption.textContent = item.caption;
  }

  let returnFocus = null;

  function open(railImages, start) {
    group = railImages;
    show(start);
    returnFocus = document.activeElement;
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("has-lightbox");
    closeBtn.focus();
  }

  function close() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("has-lightbox");
    image.src = "";
    if (returnFocus && typeof returnFocus.focus === "function") {
      returnFocus.focus();
    }
  }

  const openFrom = (img) => {
    const rail = img.closest(".media-rail");
    const imgs = Array.from(rail.querySelectorAll(".media-card__image")).map((el) => ({
      src: el.currentSrc || el.src,
      alt: el.alt || "",
      caption: (el.closest(".media-card")?.querySelector("h4")?.textContent || "").trim()
    }));
    const start = Array.from(rail.querySelectorAll(".media-card__image")).indexOf(img);
    open(imgs, Math.max(0, start));
  };

  document.addEventListener("click", (event) => {
    const img = event.target.closest(".media-rail .media-card__image");
    if (img) {
      openFrom(img);
    }
  });
  document.addEventListener("keydown", (event) => {
    const img = event.target instanceof Element ? event.target.closest(".media-rail .media-card__image") : null;
    if (img && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openFrom(img);
    }
  });

  closeBtn.addEventListener("click", close);
  prevBtn.addEventListener("click", () => show(index - 1));
  nextBtn.addEventListener("click", () => show(index + 1));
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) {
      close();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (!lightbox.classList.contains("is-open")) {
      return;
    }
    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowLeft") {
      show(index - 1);
    } else if (event.key === "ArrowRight") {
      show(index + 1);
    }
  });
}

function initPortfolioTilt() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  if (window.matchMedia("(hover: none)").matches) {
    return;
  }
  document.querySelectorAll("#portfolio .item").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 8).toFixed(2)}deg) translateY(-4px)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}
