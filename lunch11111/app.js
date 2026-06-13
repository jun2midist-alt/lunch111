// NICE API 설정
const API_KEY = 'b337fff3f7a344579f45e8a21409f58f';
const BASE_URL = 'https://open.neis.go.kr/hub';

// 대표 알러지 물질 19종 정의
const DEFAULT_ALLERGIES = [
  { id: 1, name: '난류', eng: 'Egg' },
  { id: 2, name: '우유', eng: 'Milk' },
  { id: 3, name: '메밀', eng: 'Buckwheat' },
  { id: 4, name: '땅콩', eng: 'Peanut' },
  { id: 5, name: '대두', eng: 'Soybean' },
  { id: 6, name: '밀', eng: 'Wheat' },
  { id: 7, name: '고등어', eng: 'Mackerel' },
  { id: 8, name: '게', eng: 'Crab' },
  { id: 9, name: '새우', eng: 'Shrimp' },
  { id: 10, name: '돼지고기', eng: 'Pork' },
  { id: 11, name: '복숭아', eng: 'Peach' },
  { id: 12, name: '토마토', eng: 'Tomato' },
  { id: 13, name: '아황산류', eng: 'Sulfites' },
  { id: 14, name: '호두', eng: 'Walnut' },
  { id: 15, name: '닭고기', eng: 'Chicken' },
  { id: 16, name: '쇠고기', eng: 'Beef' },
  { id: 17, name: '오징어', eng: 'Squid' },
  { id: 18, name: '조개류', eng: 'Shellfish' }, // 굴, 전복, 홍합 등 포함
  { id: 19, name: '잣', eng: 'Pine nut' }
];

// 애플리케이션 상태 관리
const state = {
  selectedSchool: JSON.parse(localStorage.getItem('selectedSchool')) || null,
  activeAllergies: JSON.parse(localStorage.getItem('activeAllergies')) || [], // [1, 2, 5, ...]
  customAllergies: JSON.parse(localStorage.getItem('customAllergies')) || [], // ['오이', '당근']
  selectedDate: getFormattedDate(new Date()), // YYYY-MM-DD
  currentMealData: [] // 현재 로드된 식단 원본 데이터
};

// DOM 요소 캐싱
const dom = {
  schoolSearchInput: document.getElementById('school-search-input'),
  searchClearBtn: document.getElementById('search-clear-btn'),
  searchResults: document.getElementById('search-results'),
  selectedSchoolCard: document.getElementById('selected-school-card'),
  currentSchoolName: document.getElementById('current-school-name'),
  currentSchoolRegion: document.getElementById('current-school-region'),
  changeSchoolBtn: document.getElementById('change-school-btn'),
  
  tabMealBtn: document.getElementById('tab-meal-btn'),
  tabAllergyBtn: document.getElementById('tab-allergy-btn'),
  tabMealContent: document.getElementById('tab-meal'),
  tabAllergyContent: document.getElementById('tab-allergy'),
  activeAllergyBadge: document.getElementById('active-allergy-badge'),
  
  mealDatePicker: document.getElementById('meal-date-picker'),
  prevDayBtn: document.getElementById('prev-day-btn'),
  nextDayBtn: document.getElementById('next-day-btn'),
  todayBtn: document.getElementById('today-btn'),
  mealStatusMessage: document.getElementById('meal-status-message'),
  mealCardsGrid: document.getElementById('meal-cards-grid'),
  
  customAllergyForm: document.getElementById('custom-allergy-form'),
  customAllergyInput: document.getElementById('custom-allergy-input'),
  customAllergyTags: document.getElementById('custom-allergy-tags'),
  defaultAllergyGrid: document.getElementById('default-allergy-grid')
};

// 초기화 함수
function init() {
  bindEvents();
  initAllergyTab();
  updateAllergyBadge();
  
  // 날짜 설정
  dom.mealDatePicker.value = state.selectedDate;
  
  // 캐싱된 학교 정보가 있는 경우 즉시 급식 로드
  if (state.selectedSchool) {
    showSelectedSchool(state.selectedSchool);
    fetchMealInfo();
  } else {
    showStatusMessage('info', '학교를 검색하고 선택해 주세요. 오늘의 급식이 나타납니다.');
  }
}

// 이벤트 바인딩
function bindEvents() {
  // 탭 네비게이션
  dom.tabMealBtn.addEventListener('click', () => switchTab('tab-meal'));
  dom.tabAllergyBtn.addEventListener('click', () => switchTab('tab-allergy'));
  
  // 학교 검색 디바운싱
  let searchTimeout;
  dom.schoolSearchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    if (query) {
      dom.searchClearBtn.classList.add('visible');
    } else {
      dom.searchClearBtn.classList.remove('visible');
    }
    
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      searchSchool(query);
    }, 400); // 400ms 디바운스
  });
  
  // 검색어 지우기
  dom.searchClearBtn.addEventListener('click', () => {
    dom.schoolSearchInput.value = '';
    dom.schoolSearchInput.focus();
    dom.searchClearBtn.classList.remove('visible');
    dom.searchResults.classList.add('hidden');
  });

  // 학교 변경 버튼 클릭
  dom.changeSchoolBtn.addEventListener('click', () => {
    state.selectedSchool = null;
    localStorage.removeItem('selectedSchool');
    dom.selectedSchoolCard.classList.add('hidden');
    dom.schoolSearchInput.parentElement.classList.remove('hidden');
    dom.schoolSearchInput.value = '';
    dom.schoolSearchInput.focus();
    dom.mealCardsGrid.classList.add('hidden');
    showStatusMessage('info', '학교를 검색하고 선택해 주세요. 오늘의 급식이 나타납니다.');
  });
  
  // 날짜 컨트롤
  dom.mealDatePicker.addEventListener('change', (e) => {
    state.selectedDate = e.target.value;
    fetchMealInfo();
  });
  
  dom.prevDayBtn.addEventListener('click', () => changeDate(-1));
  dom.nextDayBtn.addEventListener('click', () => changeDate(1));
  dom.todayBtn.addEventListener('click', () => {
    state.selectedDate = getFormattedDate(new Date());
    dom.mealDatePicker.value = state.selectedDate;
    fetchMealInfo();
  });
  
  // 커스텀 알러지 폼 제출
  dom.customAllergyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = dom.customAllergyInput.value.trim();
    if (val) {
      addCustomAllergy(val);
      dom.customAllergyInput.value = '';
    }
  });

  // 검색 외부 클릭 시 결과창 닫기
  document.addEventListener('click', (e) => {
    if (!dom.schoolSearchInput.contains(e.target) && !dom.searchResults.contains(e.target)) {
      dom.searchResults.classList.add('hidden');
    }
  });
}

// 탭 전환 로직
function switchTab(tabId) {
  if (tabId === 'tab-meal') {
    dom.tabMealBtn.classList.add('active');
    dom.tabAllergyBtn.classList.remove('active');
    dom.tabMealContent.classList.add('active');
    dom.tabAllergyContent.classList.remove('active');
    // 급식 탭으로 올 때마다 급식 메뉴 실시간 알러지 재확인 및 리렌더링
    renderMeals();
  } else if (tabId === 'tab-allergy') {
    dom.tabMealBtn.classList.remove('active');
    dom.tabAllergyBtn.classList.add('active');
    dom.tabMealContent.classList.remove('active');
    dom.tabAllergyContent.classList.add('active');
  }
}

// 알러지 뱃지 갱신
function updateAllergyBadge() {
  const total = state.activeAllergies.length + state.customAllergies.length;
  if (total > 0) {
    dom.activeAllergyBadge.textContent = total;
    dom.activeAllergyBadge.classList.remove('hidden');
  } else {
    dom.activeAllergyBadge.classList.add('hidden');
  }
}

// 날짜 변경 유틸리티
function changeDate(days) {
  const date = new Date(state.selectedDate);
  date.setDate(date.getDate() + days);
  state.selectedDate = getFormattedDate(date);
  dom.mealDatePicker.value = state.selectedDate;
  fetchMealInfo();
}

// 날짜 포맷 유틸리티 (YYYY-MM-DD)
function getFormattedDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 학교 검색 (CORS API 우회 적용)
async function searchSchool(query) {
  if (!query || query.length < 2) {
    dom.searchResults.classList.add('hidden');
    return;
  }
  
  try {
    const targetUrl = `${BASE_URL}/schoolInfo?KEY=${API_KEY}&Type=json&SCHUL_NM=${encodeURIComponent(query)}&pSize=20`;
    const res = await fetch(targetUrl);
    const data = await res.json();
    
    // JSON 문자열 처리 (allorigins의 raw 응답인 경우 JSON으로 바로 파싱됨)
    if (!data.schoolInfo) {
      dom.searchResults.innerHTML = '<div class="search-item"><span class="school-name">검색 결과가 없습니다.</span></div>';
      dom.searchResults.classList.remove('hidden');
      return;
    }
    
    const rows = data.schoolInfo[1].row;
    renderSearchResults(rows);
  } catch (error) {
    console.error('학교 검색 오류:', error);
    dom.searchResults.innerHTML = '<div class="search-item"><span class="school-name">검색 중 오류가 발생했습니다.</span></div>';
    dom.searchResults.classList.remove('hidden');
  }
}

// 학교 검색 결과 리스트 렌더링
function renderSearchResults(schools) {
  dom.searchResults.innerHTML = '';
  
  if (schools.length === 0) {
    dom.searchResults.innerHTML = '<div class="search-item"><span class="school-name">검색 결과가 없습니다.</span></div>';
    dom.searchResults.classList.remove('hidden');
    return;
  }
  
  schools.forEach(school => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'search-item';
    btn.innerHTML = `
      <span class="school-name">${school.SCHUL_NM}</span>
      <span class="school-details">${school.ATPT_OFCDC_SC_NM} | ${school.ORG_RDNMA || '주소 정보 없음'}</span>
    `;
    btn.addEventListener('click', () => {
      const schoolData = {
        name: school.SCHUL_NM,
        region: school.ATPT_OFCDC_SC_NM,
        officeCode: school.ATPT_OFCDC_SC_CODE,
        schoolCode: school.SD_SCHUL_CODE
      };
      selectSchool(schoolData);
    });
    dom.searchResults.appendChild(btn);
  });
  
  dom.searchResults.classList.remove('hidden');
}

// 학교 선택 처리
function selectSchool(school) {
  state.selectedSchool = school;
  localStorage.setItem('selectedSchool', JSON.stringify(school));
  
  // 검색바 비활성화 및 초기화
  dom.schoolSearchInput.value = '';
  dom.searchClearBtn.classList.remove('visible');
  dom.searchResults.classList.add('hidden');
  dom.schoolSearchInput.parentElement.classList.add('hidden');
  
  showSelectedSchool(school);
  fetchMealInfo();
}

// 선택한 학교 헤더 렌더링
function showSelectedSchool(school) {
  dom.currentSchoolName.textContent = school.name;
  dom.currentSchoolRegion.textContent = school.region;
  dom.selectedSchoolCard.classList.remove('hidden');
}

// 상태 메세지 노출 함수
function showStatusMessage(type, text) {
  dom.mealCardsGrid.classList.add('hidden');
  dom.mealStatusMessage.classList.remove('hidden');
  dom.mealStatusMessage.className = `status-message ${type}`;
  
  let iconName = 'info';
  if (type === 'loading') iconName = 'loader-2';
  else if (type === 'error') iconName = 'alert-triangle';
  else if (type === 'empty') iconName = 'smile';
  
  dom.mealStatusMessage.innerHTML = `
    <i data-lucide="${iconName}"></i>
    <p>${text}</p>
  `;
  lucide.createIcons();
}

// 급식 데이터 패치 (CORS API 우회 적용)
async function fetchMealInfo() {
  if (!state.selectedSchool) return;
  
  showStatusMessage('loading', '급식 정보를 불러오는 중입니다...');
  
  const ymd = state.selectedDate.replace(/-/g, '');
  const targetUrl = `${BASE_URL}/mealServiceDietInfo?KEY=${API_KEY}&Type=json&ATPT_OFCDC_SC_CODE=${state.selectedSchool.officeCode}&SD_SCHUL_CODE=${state.selectedSchool.schoolCode}&MLSV_YMD=${ymd}`;
  
  try {
    const res = await fetch(targetUrl);
    const data = await res.json();
    
    if (!data.mealServiceDietInfo) {
      state.currentMealData = [];
      showStatusMessage('empty', '해당 날짜에 등록된 급식 정보가 없습니다.');
      return;
    }
    
    state.currentMealData = data.mealServiceDietInfo[1].row;
    renderMeals();
  } catch (error) {
    console.error('급식 정보 수신 오류:', error);
    state.currentMealData = [];
    showStatusMessage('error', '급식 정보를 가져오는 과정에서 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
  }
}

// 급식 카드들 렌더링
function renderMeals() {
  if (state.currentMealData.length === 0) {
    if (state.selectedSchool) {
      showStatusMessage('empty', '해당 날짜에 등록된 급식 정보가 없습니다.');
    }
    return;
  }
  
  dom.mealStatusMessage.classList.add('hidden');
  dom.mealCardsGrid.classList.remove('hidden');
  dom.mealCardsGrid.innerHTML = '';
  
  state.currentMealData.forEach(meal => {
    const card = document.createElement('section');
    card.className = 'meal-card';
    card.setAttribute('aria-label', `${meal.MMEAL_SC_NM} 식단 정보`);
    
    // 조식, 중식, 석식별 아이콘 및 클래스 부여
    let iconName = 'sun-dim';
    let typeClass = 'lunch';
    if (meal.MMEAL_SC_NM === '조식') {
      iconName = 'sunrise';
      typeClass = 'breakfast';
    } else if (meal.MMEAL_SC_NM === '석식') {
      iconName = 'sunset';
      typeClass = 'dinner';
    }
    
    // 식단 아이템 파싱
    const menuItemsHtml = parseMenuItems(meal.DDISH_NM);
    
    // 칼로리 정돈
    const calories = meal.CAL_INFO ? meal.CAL_INFO : '정보 없음';
    
    // 영양성분 정돈 (줄바꿈이 있는 텍스트 가공)
    const nutrition = meal.NTR_INFO ? meal.NTR_INFO.replace(/<br\/>/g, ', ') : '정보 없음';
    
    card.innerHTML = `
      <div class="meal-card-header">
        <div class="meal-type ${typeClass}">
          <i data-lucide="${iconName}"></i>
          <span>${meal.MMEAL_SC_NM}</span>
        </div>
        <span class="meal-calories">${calories}</span>
      </div>
      <div class="meal-card-body">
        <ul class="menu-list">
          ${menuItemsHtml}
        </ul>
        <details class="nutrition-info">
          <summary style="cursor: pointer; outline: none; font-weight: 600; font-size: 0.85rem;">영양 및 원산지 정보</summary>
          <div style="margin-top: 8px; font-size: 0.8rem; color: var(--text-muted);">
            <p><strong>영양 정보:</strong> ${nutrition}</p>
            <p style="margin-top: 6px;"><strong>원산지 정보:</strong> ${meal.ORPLC_INFO ? meal.ORPLC_INFO.replace(/<br\/>/g, ', ') : '정보 없음'}</p>
          </div>
        </details>
      </div>
    `;
    
    dom.mealCardsGrid.appendChild(card);
  });
  
  lucide.createIcons();
}

// 식단 메뉴 분석 및 HTML 생성 (알러지 매칭)
function parseMenuItems(ddishNm) {
  if (!ddishNm) return '<li class="menu-item">등록된 메뉴가 없습니다.</li>';
  
  // <br/> 태그 단위로 쪼개기
  const items = ddishNm.split(/<br\s*\/?>/i);
  
  return items.map(item => {
    const trimmed = item.trim();
    if (!trimmed) return '';
    
    // 괄호 안에 있는 알러지 번호 추출 (예: "쇠불고기(계절/영)5.6.13.16." -> "5.6.13.16")
    // 식단명 뒤에 (1.5.6) 또는 1.5.6. 번호가 괄호 없이 있는 경우도 있고, 괄호가 중간에 껴있기도 함.
    // NICE 급식 API는 보통 메뉴명(1.2.3...) 형식 또는 메뉴명 1.2.3... 형식
    // 정규식을 사용해 숫자와 마침표 조합의 패턴을 식별
    const allergyRegex = /\(?([0-9.]+)\)?$/;
    const match = trimmed.match(allergyRegex);
    
    let menuName = trimmed;
    let allergyNumbers = [];
    
    if (match) {
      // 숫자 및 소수점 문자열 추출 후 정돈 (끝부분의 불필요한 점 제거)
      let numStr = match[1];
      if (numStr.endsWith('.')) {
        numStr = numStr.slice(0, -1);
      }
      allergyNumbers = numStr.split('.').map(n => parseInt(n, 10)).filter(n => !isNaN(n));
      
      // 쇠불고기(영)5.6.13. 에서 숫자와 괄호를 제거한 진짜 메뉴 이름 구하기
      menuName = trimmed.replace(allergyRegex, '').trim();
      // 혹시 남은 잔여 괄호 제거
      if (menuName.endsWith('(')) {
        menuName = menuName.slice(0, -1).trim();
      }
    }
    
    // 알러지 경고 여부 판정
    let isDanger = false;
    let matchedReason = '';
    
    // 1. 번호 매칭 검사
    const matchedNumber = allergyNumbers.find(num => state.activeAllergies.includes(num));
    if (matchedNumber) {
      isDanger = true;
      const matchedObj = DEFAULT_ALLERGIES.find(a => a.id === matchedNumber);
      matchedReason = matchedObj ? matchedObj.name : `알러지 번호 ${matchedNumber}`;
    }
    
    // 2. 커스텀 키워드 매칭 검사 (번호 매칭이 안되었을 때만 추가 검사)
    if (!isDanger && state.customAllergies.length > 0) {
      const matchedCustom = state.customAllergies.find(keyword => menuName.includes(keyword));
      if (matchedCustom) {
        isDanger = true;
        matchedReason = matchedCustom;
      }
    }
    
    // 알러지 성분 정보 표시 문자열 조립
    const allergyInfoText = allergyNumbers.length > 0 ? `<span class="allergy-nums">(${allergyNumbers.join('.')})</span>` : '';
    
    if (isDanger) {
      return `
        <li class="menu-item danger">
          <span>${menuName} ${allergyInfoText}</span>
          <span class="allergy-warning-indicator">
            <i data-lucide="shield-alert" style="width: 12px; height: 12px;"></i>
            ${matchedReason} 경고
          </span>
        </li>
      `;
    } else {
      return `
        <li class="menu-item">
          <span>${menuName}</span>
          ${allergyInfoText}
        </li>
      `;
    }
  }).join('');
}

// 탭 2: 알러지 설정화면 렌더링
function initAllergyTab() {
  // 1. 기본 19종 대표 알러지 물질 렌더링
  dom.defaultAllergyGrid.innerHTML = '';
  DEFAULT_ALLERGIES.forEach(item => {
    const card = document.createElement('div');
    const isActive = state.activeAllergies.includes(item.id);
    card.className = `allergy-card ${isActive ? 'active' : ''}`;
    card.innerHTML = `
      <div class="allergy-label">
        <span class="allergy-name">${item.name}</span>
        <span class="allergy-num">${item.eng} (${item.id}번)</span>
      </div>
      <label class="switch" aria-label="${item.name} 알러지 설정">
        <input type="checkbox" ${isActive ? 'checked' : ''}>
        <span class="slider"></span>
      </label>
    `;
    
    card.addEventListener('click', () => toggleDefaultAllergy(item.id, card));
    dom.defaultAllergyGrid.appendChild(card);
  });
  
  // 2. 커스텀 알러지 태그 렌더링
  renderCustomAllergyTags();
}

// 기본 알러지 온/오프 토글
function toggleDefaultAllergy(id, cardElement) {
  const index = state.activeAllergies.indexOf(id);
  const checkbox = cardElement.querySelector('input');
  
  if (index > -1) {
    state.activeAllergies.splice(index, 1);
    cardElement.classList.remove('active');
    checkbox.checked = false;
  } else {
    state.activeAllergies.push(id);
    cardElement.classList.add('active');
    checkbox.checked = true;
  }
  
  localStorage.setItem('activeAllergies', JSON.stringify(state.activeAllergies));
  updateAllergyBadge();
}

// 커스텀 알러지 검색 단어 추가
function addCustomAllergy(word) {
  const normalized = word.trim();
  if (!normalized) return;
  
  if (state.customAllergies.includes(normalized)) {
    alert('이미 추가된 단어입니다.');
    return;
  }
  
  state.customAllergies.push(normalized);
  localStorage.setItem('customAllergies', JSON.stringify(state.customAllergies));
  
  renderCustomAllergyTags();
  updateAllergyBadge();
}

// 커스텀 알러지 단어 제거
function removeCustomAllergy(word) {
  state.customAllergies = state.customAllergies.filter(item => item !== word);
  localStorage.setItem('customAllergies', JSON.stringify(state.customAllergies));
  
  renderCustomAllergyTags();
  updateAllergyBadge();
}

// 커스텀 알러지 태그 리스트 렌더링
function renderCustomAllergyTags() {
  dom.customAllergyTags.innerHTML = '';
  
  if (state.customAllergies.length === 0) {
    dom.customAllergyTags.innerHTML = '<span style="font-size:0.85rem; color:var(--text-muted);">추가된 커스텀 알러지 단어가 없습니다.</span>';
    return;
  }
  
  state.customAllergies.forEach(word => {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.innerHTML = `
      <span>${word}</span>
      <button type="button" aria-label="${word} 알러지 키워드 삭제">
        <i data-lucide="x"></i>
      </button>
    `;
    
    tag.querySelector('button').addEventListener('click', (e) => {
      e.stopPropagation();
      removeCustomAllergy(word);
    });
    
    dom.customAllergyTags.appendChild(tag);
  });
  
  lucide.createIcons();
}

// DOM 콘텐츠 로드 완료 시 초기화 진행
document.addEventListener('DOMContentLoaded', init);
