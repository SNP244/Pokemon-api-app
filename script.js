// =======================
// Pokémon App Script
// =======================

// Cache to store fetched Pokémon data by name for faster repeated access
const pokemonCache = {}; 

// DOM elements
const container = document.getElementById("data-container");
const loading = document.getElementById("loading");
const errorDiv = document.getElementById("error");
const searchInput = document.getElementById("searchInput");
const backToTopBtn = document.getElementById("backToTop");
const modal = document.getElementById("pokemonModal");
const modalBody = document.getElementById("modalBody");
const closeModal = document.getElementById("closeModal");

// Pagination & state variables
let offset = 0;
const limit = 20;
let hasMore = true; 
let isFetching = false; 

// =======================
// Utility Functions
// =======================

// Debounce function to limit how often a function is called (used for search input)
function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

// =======================
// Lazy-loading setup
// =======================

// Placeholder image for Pokémon without sprite
const placeholderDataURI = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'><rect width='96' height='96' fill='%23f3f4f6'/><text x='48' y='54' font-size='12' text-anchor='middle' fill='%239ca3af' font-family='Arial, sans-serif'>No Img</text></svg>";

// IntersectionObserver to lazy-load images when they are near the viewport
const imgObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;

    const img = entry.target;
    const src = img.dataset.src;

    if (!src) {
      observer.unobserve(img);
      img.classList.add('loaded'); // Mark placeholder as loaded
      return;
    }

    // Start loading actual image
    img.src = src;

    img.addEventListener('load', () => img.classList.add('loaded'), { once: true });
    img.addEventListener('error', () => {
      img.src = placeholderDataURI;
      img.classList.add('loaded');
    }, { once: true });

    observer.unobserve(img);
  });
}, {
  root: null,
  rootMargin: '200px',
  threshold: 0.1
});

// =======================
// Fetch Pokémon Data
// =======================

// Fetch Pokémon list from API and display each Pokémon card
async function fetchPokemon() {
  isFetching = true;
  try {
    loading.style.display = "block";
    errorDiv.textContent = "";

    // Clear container only on first load
    if (offset === 0) container.innerHTML = ""; 

    const response = await fetch(`https://pokeapi.co/api/v2/pokemon?limit=${limit}&offset=${offset}`);
    if (!response.ok) throw new Error("Failed to fetch data");

    const data = await response.json();
    const results = data.results;

    for (let pokemon of results) {
      try {
        // Check cache first
        if (pokemonCache[pokemon.name]) {
          displayPokemon(pokemonCache[pokemon.name]);
        } else {
          const pokeResponse = await fetch(pokemon.url);
          if (!pokeResponse.ok) continue;
          const pokeData = await pokeResponse.json();

          // Store in cache
          pokemonCache[pokemon.name] = pokeData;

          displayPokemon(pokeData);
        }
      } catch (innerErr) {
        console.warn("Failed to fetch Pokémon details:", pokemon.name, innerErr);
      }
    }

    // Stop fetching if fewer Pokémon than limit returned
    if (results.length < limit) hasMore = false;

    // Apply search filter after fetch
    applySearchFilter();
  } catch (error) {
    errorDiv.textContent = error.message;
  } finally {
    isFetching = false;
    loading.style.display = "none";
  }
}

// =======================
// Display Pokémon Card
// =======================

// Create a card element for a Pokémon and append to container
function displayPokemon(pokemon) {
  const card = document.createElement("div");
  card.classList.add("card");

  // Image element with lazy-loading
  const img = document.createElement("img");
  const sprite = pokemon.sprites?.front_default || "";
  img.dataset.src = sprite;              
  img.src = placeholderDataURI;          
  img.alt = pokemon.name;
  img.classList.add('lazy-img');         

  // Card content: name, height, weight
  const title = document.createElement("h3");
  title.textContent = pokemon.name.toUpperCase();
  const h = document.createElement("p");
  h.textContent = `Height: ${pokemon.height}`;
  const w = document.createElement("p");
  w.textContent = `Weight: ${pokemon.weight}`;

  card.appendChild(img);
  card.appendChild(title);
  card.appendChild(h);
  card.appendChild(w);

  // Click card to open modal
  card.addEventListener("click", () => openModal(pokemon));

  container.appendChild(card);

  // Observe image for lazy-loading
  if (sprite) imgObserver.observe(img);
  else img.classList.add('loaded');
}

// =======================
// Search Filter
// =======================

// Filter cards based on search input
function applySearchFilter() {
  const query = searchInput.value.trim().toLowerCase();
  const cards = container.querySelectorAll(".card");

  if (cards.length === 0) {
    if (!isFetching) errorDiv.textContent = "No results found";
    return;
  }

  errorDiv.textContent = "";
  let visibleCount = 0;

  cards.forEach(card => {
    const name = (card.querySelector("h3")?.textContent || "").toLowerCase();
    const match = name.includes(query);
    card.style.display = match ? "block" : "none";
    if (match) visibleCount++;
  });

  if (visibleCount === 0) errorDiv.textContent = "No results found";
}

// Debounced search handler
const onSearch = debounce(() => {
  loading.style.display = "block";
  errorDiv.textContent = "";

  setTimeout(() => {
    applySearchFilter();
    loading.style.display = isFetching ? "block" : "none";
  }, 300);
}, 250);

searchInput.addEventListener("input", onSearch);

// =======================
// Infinite Scroll & Back-to-Top
// =======================

// Fetch more Pokémon when scrolling near bottom
window.addEventListener("scroll", () => {
  if (hasMore && !isFetching && (window.innerHeight + window.scrollY) >= document.body.offsetHeight - 100) {
    offset += limit;
    fetchPokemon();
  }
});

// Show/hide Back-to-Top button
window.addEventListener("scroll", () => {
  backToTopBtn.style.display = document.documentElement.scrollTop > 200 ? "block" : "none";
});

// Smooth scroll to top
backToTopBtn.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// =======================
// Modal Logic
// =======================

// Open modal with Pokémon details
function openModal(pokemon) {
  modalBody.innerHTML = "";

  const img = document.createElement("img");
  img.src = pokemon.sprites?.front_default || "https://via.placeholder.com/96?text=No+Img";
  img.alt = pokemon.name;
  img.classList.add("modal-img");

  const name = document.createElement("h2");
  name.textContent = pokemon.name.toUpperCase();

  const id = document.createElement("p");
  id.textContent = `ID: ${pokemon.id}`;

  const type = document.createElement("p");
  type.textContent = `Type: ${pokemon.types.map(t => t.type.name).join(", ")}`;

  const abilities = document.createElement("p");
  abilities.textContent = `Abilities: ${pokemon.abilities.map(a => a.ability.name).join(", ")}`;

  modalBody.appendChild(img);
  modalBody.appendChild(name);
  modalBody.appendChild(id);
  modalBody.appendChild(type);
  modalBody.appendChild(abilities);

  modal.style.display = "flex";
}

// Close modal on close button click
closeModal.addEventListener("click", () => modal.style.display = "none");

// Close modal when clicking outside modal content
window.addEventListener("click", (e) => {
  if (e.target === modal) modal.style.display = "none";
});

// =======================
// Initial Load
// =======================
fetchPokemon();
