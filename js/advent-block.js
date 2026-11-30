// ============================================
// ADVENT CALENDAR GRID FUNCTIONALITY
// Creates and manages the interactive advent calendar grid
// ============================================

document.addEventListener('DOMContentLoaded', function() {
  const grid = document.getElementById('advent-grid');
  if (!grid) return;

  const currentDate = new Date();

  // Advent calendar year from the header (e.g. "Adventskalender 2025")
  const headerText = document.querySelector('.advent-header')?.textContent || '';
  const yearMatch = headerText.match(/(\d{4})/);
  const calendarYear = yearMatch ? parseInt(yearMatch[1], 10) : currentDate.getFullYear();

  // Preview mode: ?advent-preview=N simulates "today" as Dec N of the calendar year
  const previewParam = parseInt(new URLSearchParams(window.location.search).get('advent-preview'), 10);
  const effectiveDate = (!isNaN(previewParam) && previewParam >= 1 && previewParam <= 31)
    ? new Date(calendarYear, 11, previewParam, 12)
    : currentDate;

  // localStorage key marking today's door as opened (resets each day)
  const todayOpenedKey = `advent-today-opened-${effectiveDate.getFullYear()}-${effectiveDate.getMonth() + 1}-${effectiveDate.getDate()}`;

  const isToday = effectiveDate.getMonth() === 11
    && effectiveDate.getFullYear() === calendarYear
    && effectiveDate.getDate() <= 24;
  const todayNumber = isToday ? effectiveDate.getDate() : null;

  // Create 24 doors in numeric order
  const doorNumbers = Array.from({length: 24}, (_, i) => i + 1);

  // Create door elements
  doorNumbers.forEach(number => {
    const door = document.createElement('a');
    door.className = 'door';
    door.href = `tuerchen.html?day=${number}`;
    door.dataset.day = number;

    const doorNumber = document.createElement('div');
    doorNumber.className = 'door-number';
    doorNumber.textContent = number;

    door.appendChild(doorNumber);

    // Today's door is sealed until the visitor opens it
    if (number === todayNumber) {
      initTodayDoor(door, number, todayOpenedKey);
    // Doors unlock at the start of their date (Dec <number>, calendarYear)
    } else if (effectiveDate < new Date(calendarYear, 11, number)) {
      door.classList.add('locked');
      door.removeAttribute('href');
      door.style.cursor = 'not-allowed';
    } else {
      // Past doors: fetch the cover image
      fetchDoorCover(door, number);
    }

    grid.appendChild(door);
  });

  // Click handling: locked doors do nothing, sealed (today) doors open first
  grid.addEventListener('click', function(e) {
    const door = e.target.closest('.door');
    if (!door) return;

    if (door.classList.contains('locked')) {
      e.preventDefault();
    } else if (door.classList.contains('sealed')) {
      e.preventDefault();
      openTodayDoor(door, todayOpenedKey);
    }
  });
});

// Mark today's door as sealed until the visitor opens it
async function initTodayDoor(door, number, openedKey) {
  door.classList.add('today', 'sealed');

  const coverPath = await fetchCoverPath(number);

  // Already opened earlier today -> show as normal opened door
  if (wasOpenedToday(openedKey) && coverPath) {
    applyOpened(door, coverPath);
    return;
  }

  if (coverPath) door.dataset.cover = coverPath;
}

function wasOpenedToday(openedKey) {
  try {
    return localStorage.getItem(openedKey) === '1';
  } catch (e) {
    return false;
  }
}

function markOpenedToday(openedKey) {
  try {
    localStorage.setItem(openedKey, '1');
  } catch (e) { /* storage unavailable */ }
}

// Play the opening animation, reveal the cover, then navigate to the Türchen page
function openTodayDoor(door, openedKey) {
  if (door.classList.contains('opening')) return;

  door.classList.add('opening');
  spawnSparkles(door);

  setTimeout(() => {
    const coverPath = door.dataset.cover;
    if (coverPath) {
      applyOpened(door, coverPath);
    } else {
      door.classList.remove('sealed', 'opening');
    }
    markOpenedToday(openedKey);

    // Navigate to the Türchen page shortly after the reveal
    setTimeout(() => {
      window.location.href = door.href;
    }, 1100);
  }, 650);
}

function applyOpened(door, coverPath) {
  door.style.backgroundImage = `url('${coverPath}')`;
  door.classList.remove('sealed', 'opening');
  door.classList.add('opened');
}

// Little sparkle burst when the door opens
function spawnSparkles(door) {
  for (let i = 0; i < 10; i++) {
    const sparkle = document.createElement('span');
    sparkle.className = 'sparkle';
    sparkle.textContent = '✦';
    sparkle.style.left = (20 + Math.random() * 60) + '%';
    sparkle.style.top = (20 + Math.random() * 40) + '%';
    sparkle.style.animationDelay = (Math.random() * 0.25) + 's';
    sparkle.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
    door.appendChild(sparkle);
    setTimeout(() => sparkle.remove(), 1200);
  }
}

// Fetch the cover path from a day's markdown frontmatter
async function fetchCoverPath(day) {
  try {
    const dayPadded = String(day).padStart(2, '0');
    const response = await fetch(`content/advent/day${dayPadded}.md`);
    if (!response.ok) {
      console.error(`Fehler beim Laden von Tag ${day}:`, response.status);
      return null;
    }

    const text = await response.text();
    const coverMatch = text.match(/cover:\s*['"]?([^'"\n]+)['"]?/);

    if (!coverMatch || !coverMatch[1]) {
      console.warn(`Kein Cover für Tag ${day} gefunden`);
      return null;
    }

    let coverPath = coverMatch[1].trim().replace(/^['"]|['"]$/g, '');

    // Resolve relative paths against the img/ directory
    if (!coverPath.startsWith('http') && !coverPath.startsWith('/') && !coverPath.startsWith('img/')) {
      coverPath = `img/${coverPath}`;
    }

    return coverPath;
  } catch (error) {
    console.error('Error fetching door cover:', error);
    return null;
  }
}

// Function to fetch and set door cover image (for past doors)
async function fetchDoorCover(door, day) {
  const coverPath = await fetchCoverPath(day);
  if (coverPath) {
    applyOpened(door, coverPath);
  }
}
