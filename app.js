import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, TABLE_NAME } from './config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const CATEGORIES = ['수업 업무', '행정 업무', '사적 업무', 'AI tool', '기타'];

const state = {
  cards: [],
  category: '전체',
  tool: '전체',
  search: '',
  sort: 'pinned_newest',
  view: localStorage.getItem('padlet_view') || 'wall',
  theme: localStorage.getItem('padlet_theme') || 'dots',
  selectedColor: 'white',
  likedIds: new Set(JSON.parse(localStorage.getItem('padlet_liked_ids') || '[]')),
};

// DOM 요소
const els = {
  syncStatus: document.getElementById('syncStatus'),
  boardContent: document.getElementById('boardContent'),
  emptyState: document.getElementById('emptyState'),
  cardCountText: document.getElementById('cardCountText'),
  searchInput: document.getElementById('searchInput'),
  categoryPills: document.getElementById('categoryPills'),
  toolFilter: document.getElementById('toolFilter'),
  sortSelect: document.getElementById('sortSelect'),
  viewButtons: document.querySelectorAll('.view-btn'),
  themeButtons: document.querySelectorAll('[data-theme-btn]'),
  cardModal: document.getElementById('cardModal'),
  modalTitle: document.getElementById('modalTitle'),
  cardForm: document.getElementById('cardForm'),
  cardIdInput: document.getElementById('cardIdInput'),
  urlInput: document.getElementById('urlInput'),
  titleInput: document.getElementById('titleInput'),
  descInput: document.getElementById('descInput'),
  categoryInput: document.getElementById('categoryInput'),
  toolInput: document.getElementById('toolInput'),
  authorInput: document.getElementById('authorInput'),
  pinnedInput: document.getElementById('pinnedInput'),
  colorPicker: document.getElementById('colorPicker'),
  toastContainer: document.getElementById('toastContainer'),
};

// 유틸리티
function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function isSafeHttpUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function getFaviconUrl(url) {
  const domain = getDomain(url);
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const diffSec = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diffSec < 60) return '방금 전';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}일 전`;
  return new Date(isoString).toLocaleDateString('ko-KR');
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 2400);
}

function setSyncStatus(status, label) {
  els.syncStatus.classList.remove('connected', 'error');
  if (status) els.syncStatus.classList.add(status);
  els.syncStatus.querySelector('.sync-text').textContent = label;
}

// 테마 & 뷰 적용
function applyTheme(theme) {
  state.theme = theme;
  document.body.setAttribute('data-theme', theme);
  localStorage.setItem('padlet_theme', theme);
  els.themeButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeBtn === theme);
  });
}

function applyView(view) {
  state.view = view;
  localStorage.setItem('padlet_view', view);
  els.viewButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === view);
  });
  renderBoard();
}

// 필터링 & 정렬
function getFilteredCards() {
  const q = state.search.trim().toLowerCase();

  const filtered = state.cards.filter((card) => {
    if (state.category !== '전체' && card.category !== state.category) return false;
    if (state.tool !== '전체' && card.ai_tool !== state.tool) return false;
    if (!q) return true;
    const haystack = [card.title, card.description, card.url, card.category, card.ai_tool, card.author]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  filtered.sort((a, b) => {
    if (state.sort === 'likes') {
      return (b.likes - a.likes) || (new Date(b.created_at) - new Date(a.created_at));
    }
    if (state.sort === 'title') {
      return a.title.localeCompare(b.title, 'ko');
    }
    // pinned_newest
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  return filtered;
}

// 카드 HTML 생성
function createCardElement(card) {
  const el = document.createElement('article');
  el.className = 'padlet-card';
  el.dataset.color = card.card_color || 'white';
  el.dataset.id = card.id;

  const hasLink = Boolean(card.url && isSafeHttpUrl(card.url));
  const safeUrl = hasLink ? card.url : '';
  const domain = hasLink ? getDomain(safeUrl) : '';
  const isLiked = state.likedIds.has(card.id);

  el.innerHTML = `
    <div class="card-top">
      <div class="card-badges">
        ${card.is_pinned ? '<span class="badge badge-pin">📌 고정됨</span>' : ''}
        <span class="badge badge-category">${escapeHtml(card.category)}</span>
        <span class="badge badge-tool">${escapeHtml(card.ai_tool)}</span>
      </div>
      <div class="card-actions">
        <button type="button" class="card-action-btn ${card.is_pinned ? 'pinned' : ''}" data-action="pin" title="${card.is_pinned ? '고정 해제' : '상단 고정'}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="${card.is_pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>
        </button>
        <button type="button" class="card-action-btn" data-action="edit" title="수정">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
        </button>
        <button type="button" class="card-action-btn delete" data-action="delete" title="삭제">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
        </button>
      </div>
    </div>

    <h3 class="card-title">${escapeHtml(card.title)}</h3>
    ${card.description ? `<p class="card-desc">${escapeHtml(card.description)}</p>` : ''}

    ${
      hasLink
        ? `<div class="link-preview">
            <img class="link-favicon" src="${escapeHtml(getFaviconUrl(safeUrl))}" alt="" loading="lazy" onerror="this.style.display='none'" />
            <a class="link-info" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
              <div class="link-domain">${escapeHtml(domain)} ↗</div>
              <div class="link-url">${escapeHtml(safeUrl)}</div>
            </a>
            <button type="button" class="copy-link-btn" data-action="copy">복사</button>
          </div>`
        : ''
    }

    <div class="card-footer">
      <span>${card.author ? `${escapeHtml(card.author)} · ` : ''}${formatRelativeTime(card.created_at)}</span>
      <button type="button" class="like-btn ${isLiked ? 'liked' : ''}" data-action="like">
        <span>${isLiked ? '❤️' : '🤍'}</span>
        <span>${card.likes || 0}</span>
      </button>
    </div>
  `;

  el.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'copy') {
      navigator.clipboard.writeText(safeUrl).then(() => showToast('링크가 복사되었습니다!'));
    } else if (action === 'like') {
      toggleLike(card);
    } else if (action === 'pin') {
      togglePin(card);
    } else if (action === 'edit') {
      openModal(card);
    } else if (action === 'delete') {
      deleteCard(card);
    }
  });

  return el;
}

// 보드 렌더링
function renderBoard() {
  const cards = getFilteredCards();
  els.cardCountText.textContent = `총 ${cards.length}개의 AI 링크`;
  els.boardContent.innerHTML = '';

  if (cards.length === 0) {
    els.emptyState.classList.remove('hidden');
    els.boardContent.className = 'board-grid';
    return;
  }

  els.emptyState.classList.add('hidden');

  if (state.view === 'shelf') {
    els.boardContent.className = 'board-shelf';
    const categoriesToShow = state.category === '전체' ? CATEGORIES : [state.category];

    categoriesToShow.forEach((cat) => {
      const catCards = cards.filter((c) => c.category === cat);
      const col = document.createElement('section');
      col.className = 'shelf-column';
      col.innerHTML = `
        <div class="shelf-header">
          <h2 class="shelf-title">${escapeHtml(cat)}</h2>
          <span class="shelf-count">${catCards.length}</span>
        </div>
      `;
      catCards.forEach((card) => col.appendChild(createCardElement(card)));
      els.boardContent.appendChild(col);
    });
  } else {
    els.boardContent.className = 'board-grid';
    cards.forEach((card) => els.boardContent.appendChild(createCardElement(card)));
  }
}

// Supabase CRUD
async function fetchCards() {
  try {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    state.cards = data || [];
    setSyncStatus('connected', '실시간 동기화');
    renderBoard();
  } catch (err) {
    console.error('Failed to fetch cards:', err);
    setSyncStatus('error', '연결 오류');
    showToast('데이터를 불러오는 중 오류가 발생했습니다.');
  }
}

async function saveCard(e) {
  e.preventDefault();
  const id = els.cardIdInput.value.trim();
  const rawUrl = els.urlInput.value.trim();
  const url = rawUrl ? normalizeUrl(rawUrl) : '';

  if (rawUrl && !isSafeHttpUrl(url)) {
    showToast('올바른 http:// 또는 https:// 링크를 입력해주세요.');
    els.urlInput.focus();
    return;
  }

  const author = els.authorInput.value.trim();
  if (author) localStorage.setItem('padlet_author', author);

  const payload = {
    title: els.titleInput.value.trim(),
    url,
    description: els.descInput.value.trim(),
    category: els.categoryInput.value,
    ai_tool: els.toolInput.value,
    card_color: state.selectedColor,
    author,
    is_pinned: els.pinnedInput.checked,
    updated_at: new Date().toISOString(),
  };

  try {
    if (id) {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      state.cards = state.cards.map((c) => (c.id === id ? data : c));
      showToast('카드가 수정되었습니다.');
    } else {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .insert([payload])
        .select()
        .single();
      if (error) throw error;
      if (!state.cards.some((c) => c.id === data.id)) {
        state.cards.unshift(data);
      }
      showToast('새 AI 링크가 추가되었습니다!');
    }
    closeModal();
    renderBoard();
  } catch (err) {
    console.error('Save error:', err);
    showToast('저장 중 오류가 발생했습니다.');
  }
}

async function toggleLike(card) {
  const alreadyLiked = state.likedIds.has(card.id);
  const nextLikes = Math.max(0, (card.likes || 0) + (alreadyLiked ? -1 : 1));

  if (alreadyLiked) {
    state.likedIds.delete(card.id);
  } else {
    state.likedIds.add(card.id);
  }
  localStorage.setItem('padlet_liked_ids', JSON.stringify([...state.likedIds]));
  card.likes = nextLikes;
  renderBoard();

  const { error } = await supabase
    .from(TABLE_NAME)
    .update({ likes: nextLikes })
    .eq('id', card.id);

  if (error) console.error('Like update failed:', error);
}

async function togglePin(card) {
  const nextPinned = !card.is_pinned;
  card.is_pinned = nextPinned;
  renderBoard();

  const { error } = await supabase
    .from(TABLE_NAME)
    .update({ is_pinned: nextPinned })
    .eq('id', card.id);

  if (error) {
    console.error('Pin update failed:', error);
    showToast('고정 상태 변경에 실패했습니다.');
  } else {
    showToast(nextPinned ? '상단에 고정했습니다.' : '고정을 해제했습니다.');
  }
}

async function deleteCard(card) {
  if (!confirm(`"${card.title}" 카드를 삭제할까요?`)) return;

  const { error } = await supabase.from(TABLE_NAME).delete().eq('id', card.id);
  if (error) {
    console.error('Delete failed:', error);
    showToast('삭제 중 오류가 발생했습니다.');
    return;
  }
  state.cards = state.cards.filter((c) => c.id !== card.id);
  renderBoard();
  showToast('카드가 삭제되었습니다.');
}

// 모달 제어
function setSelectedColor(color) {
  state.selectedColor = color || 'white';
  els.colorPicker.querySelectorAll('.color-swatch').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.color === state.selectedColor);
  });
}

function openModal(card = null) {
  els.cardForm.reset();
  if (card) {
    els.modalTitle.textContent = '링크 카드 수정';
    els.cardIdInput.value = card.id;
    els.urlInput.value = card.url || '';
    els.titleInput.value = card.title;
    els.descInput.value = card.description || '';
    els.categoryInput.value = card.category || '수업 업무';
    els.toolInput.value = card.ai_tool || 'Gemini';
    els.authorInput.value = card.author || '';
    els.pinnedInput.checked = Boolean(card.is_pinned);
    setSelectedColor(card.card_color || 'white');
  } else {
    els.modalTitle.textContent = '새 AI 링크 추가';
    els.cardIdInput.value = '';
    els.authorInput.value = localStorage.getItem('padlet_author') || '';
    setSelectedColor('white');
  }

  els.cardModal.classList.remove('hidden');
  setTimeout(() => els.urlInput.focus(), 40);
}

function closeModal() {
  els.cardModal.classList.add('hidden');
}

// 실시간 구독
function subscribeRealtime() {
  supabase
    .channel('ai_link_cards_changes')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLE_NAME },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          if (!state.cards.some((c) => c.id === payload.new.id)) {
            state.cards.unshift(payload.new);
          }
        } else if (payload.eventType === 'UPDATE') {
          state.cards = state.cards.map((c) => (c.id === payload.new.id ? payload.new : c));
        } else if (payload.eventType === 'DELETE') {
          state.cards = state.cards.filter((c) => c.id !== payload.old.id);
        }
        renderBoard();
      }
    )
    .subscribe();
}

// 이벤트 바인딩
function bindEvents() {
  document.getElementById('openAddModalBtn').addEventListener('click', () => openModal());
  document.getElementById('fabAddBtn').addEventListener('click', () => openModal());
  document.getElementById('emptyAddBtn').addEventListener('click', () => openModal());
  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('cancelModalBtn').addEventListener('click', closeModal);

  els.cardModal.addEventListener('click', (e) => {
    if (e.target === els.cardModal) closeModal();
  });

  els.cardForm.addEventListener('submit', saveCard);

  els.colorPicker.addEventListener('click', (e) => {
    const swatch = e.target.closest('.color-swatch');
    if (swatch) setSelectedColor(swatch.dataset.color);
  });

  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderBoard();
  });

  els.categoryPills.addEventListener('click', (e) => {
    const pill = e.target.closest('.pill');
    if (!pill) return;
    state.category = pill.dataset.category;
    els.categoryPills.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    renderBoard();
  });

  els.toolFilter.addEventListener('change', (e) => {
    state.tool = e.target.value;
    renderBoard();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderBoard();
  });

  els.viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyView(btn.dataset.view));
  });

  els.themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.themeBtn));
  });

  document.addEventListener('keydown', (e) => {
    const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (e.key === 'Escape' && !els.cardModal.classList.contains('hidden')) {
      closeModal();
    } else if (!isTyping && e.key === '/') {
      e.preventDefault();
      els.searchInput.focus();
    } else if (!isTyping && (e.key === 'n' || e.key === 'N')) {
      e.preventDefault();
      openModal();
    }
  });
}

// 초기화
applyTheme(state.theme);
applyView(state.view);
bindEvents();
fetchCards();
subscribeRealtime();