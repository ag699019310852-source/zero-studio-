const LOCAL_ANIME_JSON = "./anime.json";

const FALLBACK_ANIME = [
  {
    id: 52991,
    title: "Frieren: Beyond Journey's End",
    genre: "Fantasy",
    subLabel: "Sub | Dub",
    year: 2023,
    rating: "9.3",
    poster: "",
    synopsis: "Demon King ko harane ke baad elf mage Frieren insaani rishton aur yaadon ko samajhne nikalti hai.",
    trailerEmbed: "",
    url: "https://myanimelist.net/anime/52991"
  }
];

const FALLBACK_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Horror",
  "Romance",
  "Sci-Fi",
  "Sports",
  "Slice of Life",
  "Anime"
];

let allAnime = [];
let activeGenre = "all";
let onlyWatchlist = false;
let currentItems = [];
let searchTimer = null;
let watchlist = JSON.parse(localStorage.getItem("anime_watchlist_v2") || "[]");

const grid = document.getElementById("animeGrid");
const statusText = document.getElementById("statusText");
const searchInput = document.getElementById("searchInput");
const watchlistToggle = document.getElementById("watchlistToggle");
const genreFilters = document.getElementById("genreFilters");
const genreSelect = document.getElementById("genreSelect");
const modal = document.getElementById("playerModal");
const modalTitle = document.getElementById("modalTitle");
const videoWrap = document.getElementById("videoWrap");
const modalSynopsis = document.getElementById("modalSynopsis");
const modalLinks = document.getElementById("modalLinks");

function saveWatchlist() {
  localStorage.setItem("anime_watchlist_v2", JSON.stringify(watchlist));
  if (watchlistToggle) {
    watchlistToggle.textContent = `Watchlist (${watchlist.length})`;
  }
}

function isSaved(id) {
  return watchlist.some((item) => String(item.id) === String(id));
}

function toggleWatchlistItem(anime) {
  watchlist = isSaved(anime.id)
    ? watchlist.filter((w) => String(w.id) !== String(anime.id))
    : [anime, ...watchlist];
  saveWatchlist();
  render(onlyWatchlist ? watchlist : currentItems);
}

function setActiveCategory(genreValue) {
  onlyWatchlist = false;
  watchlistToggle?.classList.remove("active");
  activeGenre = String(genreValue || "all");

  if (genreSelect) {
    genreSelect.value = activeGenre;
  }

  genreFilters?.querySelectorAll("[data-genre]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.genre === activeGenre);
  });

  applyFilters();
}

function populateGenreUI(genres) {
  if (!genreFilters || !genreSelect) return;

  genreFilters.querySelectorAll("[data-genre]:not([data-genre='all'])").forEach((el) => el.remove());
  Array.from(genreSelect.options).forEach((opt) => {
    if (opt.value !== "all") opt.remove();
  });

  const uniqueNames = Array.from(
    new Set(
      (genres || [])
        .map((g) => (typeof g === "string" ? g : g.name))
        .map((name) => String(name || "").trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  uniqueNames.forEach((name) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-ghost";
    btn.dataset.genre = name;
    btn.textContent = name;
    if (btn.dataset.genre === activeGenre) btn.classList.add("active");
    btn.addEventListener("click", () => setActiveCategory(name));
    genreFilters.appendChild(btn);

    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    if (opt.value === activeGenre) opt.selected = true;
    genreSelect.appendChild(opt);
  });
}

function normalizeJsonItem(item, index) {
  const rawGenre = Array.isArray(item.genre)
    ? item.genre[0]
    : Array.isArray(item.genres)
      ? (item.genres[0]?.name || item.genres[0])
      : item.genre;

  return {
    id: item.id ?? `json-${index + 1}`,
    title: item.title || item.title_english || "Untitled Anime",
    genre: rawGenre || "Anime",
    subLabel: item.subLabel || item.audio || "Sub | Dub",
    year: item.year || "—",
    rating: item.rating || "N/A",
    poster: item.poster || "",
    synopsis: item.synopsis || "Synopsis available nahi hai.",
    trailerEmbed: item.trailerEmbed || "",
    url: item.url || "#"
  };
}

function applyFilters() {
  if (onlyWatchlist) {
    if (statusText) {
      statusText.textContent = `Saved titles: ${watchlist.length}`;
    }
    render(watchlist);
    return;
  }

  const query = (searchInput?.value || "").trim().toLowerCase();

  currentItems = allAnime.filter((item) => {
    const matchTitle = !query || String(item.title).toLowerCase().includes(query);
    const matchGenre =
      activeGenre === "all" ||
      String(item.genre).toLowerCase() === String(activeGenre).toLowerCase();
    return matchTitle && matchGenre;
  });

  if (statusText) {
    statusText.textContent = `anime.json se ${currentItems.length} titles loaded`;
  }
  render(currentItems);
}

async function loadAnimeFromJson() {
  if (statusText) {
    statusText.textContent = "anime.json se anime load ho rahe hain...";
  }

  try {
    const res = await fetch(LOCAL_ANIME_JSON);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.items || []);

    if (!list.length) {
      allAnime = FALLBACK_ANIME;
      populateGenreUI(FALLBACK_GENRES);
      if (statusText) {
        statusText.textContent = "anime.json khaali hai — fallback data dikh raha hai.";
      }
      currentItems = allAnime;
      render(currentItems);
      return;
    }

    allAnime = list.map(normalizeJsonItem);
    const dynamicGenres = [...FALLBACK_GENRES, ...allAnime.map((a) => a.genre)];
    populateGenreUI(dynamicGenres);
    applyFilters();
  } catch (err) {
    console.error("Failed to load anime.json:", err);
    allAnime = FALLBACK_ANIME;
    populateGenreUI(FALLBACK_GENRES);
    currentItems = allAnime;
    if (statusText) {
      statusText.textContent = "anime.json load nahi ho paayi (Live Server check karein) — fallback dikh raha hai.";
    }
    render(currentItems);
  }
}

function openPlayer(anime) {
  if (!modal) return;
  if (modalTitle) modalTitle.textContent = anime.title;
  if (modalSynopsis) modalSynopsis.textContent = anime.synopsis;
  if (videoWrap) videoWrap.innerHTML = "";
  if (modalLinks) modalLinks.innerHTML = "";

  if (anime.trailerEmbed && videoWrap) {
    videoWrap.style.display = "";
    const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(anime.trailerEmbed);
    if (isDirectVideo) {
      const videoEl = document.createElement("video");
      videoEl.src = anime.trailerEmbed;
      videoEl.controls = true;
      videoEl.autoplay = true;
      videoWrap.appendChild(videoEl);
    } else {
      const iframe = document.createElement("iframe");
      iframe.src = anime.trailerEmbed;
      iframe.title = `${anime.title} trailer`;
      iframe.allowFullscreen = true;
      videoWrap.appendChild(iframe);
    }
  } else if (videoWrap) {
    videoWrap.style.display = "none";
  }

  if (modalLinks) {
    const modalSaveBtn = document.createElement("button");
    modalSaveBtn.type = "button";
    modalSaveBtn.className = "btn btn-ghost";
    const updateModalSaveLabel = () => {
      modalSaveBtn.textContent = isSaved(anime.id) ? "Saved in Watchlist" : "+ Add to Watchlist";
    };
    updateModalSaveLabel();
    modalSaveBtn.addEventListener("click", () => {
      toggleWatchlistItem(anime);
      updateModalSaveLabel();
    });
    modalLinks.appendChild(modalSaveBtn);

    if (anime.url && anime.url !== "#") {
      const linkEl = document.createElement("a");
      linkEl.className = "btn";
      linkEl.href = anime.url;
      linkEl.target = "_blank";
      linkEl.rel = "noopener noreferrer";
      linkEl.textContent = "Source Page Open Karein";
      modalLinks.appendChild(linkEl);
    }
  }

  if (typeof modal.showModal === "function") {
    modal.showModal();
  } else {
    modal.setAttribute("open", "");
  }
}

function closePlayerModal() {
  if (videoWrap) videoWrap.innerHTML = "";
  if (modal && typeof modal.close === "function") {
    modal.close();
  } else {
    modal?.removeAttribute("open");
  }
}

function render(items) {
  if (!grid) return;
  grid.innerHTML = "";

  if (!items.length) {
    const empty = document.createElement("p");
    empty.style.color = "#9ca3af";
    empty.textContent = onlyWatchlist ? "Watchlist abhi khaali hai." : "Koi anime nahi mila.";
    grid.appendChild(empty);
    return;
  }

  items.forEach((anime) => {
    const saved = isSaved(anime.id);

    const card = document.createElement("article");
    card.className = "card";
    card.addEventListener("click", (e) => {
      if (e.target.closest("button, a")) return;
      openPlayer(anime);
    });

    const posterWrap = document.createElement("div");
    posterWrap.className = "poster-wrap";

    if (anime.poster) {
      posterWrap.style.setProperty("--poster-bg", `url("${anime.poster.replace(/"/g, '\\"')}")`);
      const img = document.createElement("img");
      img.src = anime.poster;
      img.alt = anime.title;
      img.loading = "lazy";
      posterWrap.appendChild(img);
    }

    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = anime.genre;
    posterWrap.appendChild(tag);

    const body = document.createElement("div");
    body.className = "card-body";

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = anime.title;

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = anime.subLabel || "Sub | Dub";

    const synopsis = document.createElement("p");
    synopsis.className = "synopsis";
    synopsis.textContent = anime.synopsis;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const watchBtn = document.createElement("button");
    watchBtn.type = "button";
    watchBtn.className = "btn";
    watchBtn.textContent = anime.trailerEmbed ? "Trailer" : "Info";
    watchBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openPlayer(anime);
    });

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "btn btn-ghost";
    saveBtn.textContent = saved ? "Saved" : "+ List";
    saveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleWatchlistItem(anime);
    });

    actions.append(watchBtn, saveBtn);
    body.append(title, meta, synopsis, actions);
    card.append(posterWrap, body);
    grid.appendChild(card);
  });
}

genreFilters?.querySelector('[data-genre="all"]')?.addEventListener("click", () => {
  setActiveCategory("all");
});

genreSelect?.addEventListener("change", (e) => {
  setActiveCategory(e.target.value);
});

watchlistToggle?.addEventListener("click", () => {
  onlyWatchlist = !onlyWatchlist;
  watchlistToggle.classList.toggle("active", onlyWatchlist);
  applyFilters();
});

searchInput?.addEventListener("input", () => {
  onlyWatchlist = false;
  watchlistToggle?.classList.remove("active");
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applyFilters, 250);
});

document.getElementById("closeModal")?.addEventListener("click", closePlayerModal);

modal?.addEventListener("click", (e) => {
  if (e.target === modal) {
    closePlayerModal();
  }
});

saveWatchlist();
loadAnimeFromJson();