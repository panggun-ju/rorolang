// ============================================
// RoRo Lang 트랙 데이터구조 정의
// ============================================

/**
 * 블록 정의
 * @typedef {Object} Block
 * @property {string} type - 블록 타입 (ob, yeoja, ingan, gangnam, ah, damn, girl, eee, sexy 등)
 * @property {number} time - 블록 시작 시간 (초 단위)
 * @property {number} duration - 블록 지속 시간 (초 단위, 기본 0.5초 / 1.5배속 적용 시 약 0.33초)
 * @property {string} [trackId] - 트랙 ID (track1 = 코드 트랙, track2~5 = 음악 트랙)
 */

/**
 * 트랙 정의
 * @typedef {Object} Track
 * @property {string} id - 트랙 ID
 * @property {string} name - 트랙 이름
 * @property {Block[]} blocks - 블록 배열 (time 기준 오름차순 정렬)
 * @property {boolean} isCodeTrack - 코드 트랙 여부
 */

/**
 * 프로젝트 정의
 * @typedef {Object} RoroProject
 * @property {number} bpm - BPM (비트 per 분)
 * @property {Track[]} tracks - 트랙 배열
 */

// ============================================
// 사운드 재생 규칙 (사용자 요구사항 기반)
// ============================================

/**
 * [사운드 재생 규칙]
 * 
 * 1. BPM: 프로젝트 로드 시 설정 (기본 120)
 *    - 1박자 = 60/BPM 초
 *    - 16비트 스냅 = (60/BPM) / 4 초
 * 
 * 2. ob (숫자 1):
 *    - 반복적으로 박자마다 배치 (16비트 스텝 단위)
 *    - 연속된 ob는 붙어서 배치 (0.33초 간격)
 * 
 * 3. yeoja (문장 끝):
 *    - 직전 블록이 ob가 아닐 경우: 바로 붙어서 재생 (간격 0)
 *    - 직전 블록이 ob일 경우: ob와 동일한 간격으로 배치
 * 
 * 4. ah (출력):
 *    - 앞뒤로 한 박자씩 띄움 (여유 있게)
 *    - ah 블록 자체도 지속 시간 포함
 * 
 * 5. eee (종료):
 *    - 한 박자(한 줄) 띄우고 배치
 * 
 * 6. ingan/gangnam (연산자):
 *    - 앞뒤 값 사이에 배치, 간격 최소화
 * 
 * 7. damn/girl (루프):
 *    - 일반 블록과 동일한 간격
 */

// ============================================
// 헬퍼 함수
// ============================================

const DEFAULT_BPM = 120;
const BLOCK_DURATION = 0.5 / 1.5; // 원본 0.5초를 1.5배속으로 재생 ≈ 0.333초

function getBeatDuration(bpm) {
    return 60 / bpm; // 1박자 (4분음표)
}

function get16thDuration(bpm) {
    return getBeatDuration(bpm) / 4; // 16분음표 (스텝)
}

function getDuration(type, bpm = DEFAULT_BPM) {
    // 사운드 파일 기반 지속 시간 (1.5배속 적용)
    const durationMap = {
        'ob': 0.333,
        'yeoja': 0.333,
        'ingan': 0.333,
        'gangnam': 0.333,
        'ah': 0.333,
        'damn': 0.333,
        'girl': 0.333,
        'eee': 0.333,
        'sexy': 0.333,
        '0+0': 0.333
    };
    return durationMap[type] || BLOCK_DURATION;
}

// ============================================
// 예시 1: 더하기 (3 + 5 = 8)
// ============================================

const example1AddProject = {
    bpm: 120,
    description: "3 + 5 = 8 계산 및 출력",
    tracks: [
        {
            id: "track1",
            name: "코드 트랙",
            isCodeTrack: true,
            blocks: [
                // ob ob ob = 3 (첫 번째 피연산자)
                { type: "ob", time: 0.000, duration: 0.333 },
                { type: "ob", time: 0.333, duration: 0.333 },
                { type: "ob", time: 0.667, duration: 0.333 },
                
                // ingan (더하기 연산)
                { type: "ingan", time: 1.000, duration: 0.333 },
                
                // ob ob ob ob ob = 5 (두 번째 피연산자)
                { type: "ob", time: 1.333, duration: 0.333 },
                { type: "ob", time: 1.667, duration: 0.333 },
                { type: "ob", time: 2.000, duration: 0.333 },
                { type: "ob", time: 2.333, duration: 0.333 },
                { type: "ob", time: 2.667, duration: 0.333 },
                
                // result yeoja (변수 저장)
                { type: "result", time: 3.000, duration: 0.333 },
                { type: "yeoja", time: 3.333, duration: 0.333 },
                
                // ah result yeoja (출력)
                { type: "ah", time: 4.000, duration: 0.333 },      // ah 앞 한 박자 띄움
                { type: "result", time: 4.667, duration: 0.333 },
                { type: "yeoja", time: 5.000, duration: 0.333 },
                
                // eee (종료) - 한 박자 띄우고
                { type: "eee", time: 6.000, duration: 0.333 }
            ]
        },
        {
            id: "track2",
            name: "음악 트랙 1",
            isCodeTrack: false,
            blocks: []
        },
        {
            id: "track3",
            name: "음악 트랙 2",
            isCodeTrack: false,
            blocks: []
        },
        {
            id: "track4",
            name: "음악 트랙 3",
            isCodeTrack: false,
            blocks: []
        },
        {
            id: "track5",
            name: "음악 트랙 4",
            isCodeTrack: false,
            blocks: []
        }
    ]
};

// ============================================
// 예시 2: 카운트다운 (10 → 1 출력)
// ============================================

const example2CountdownProject = {
    bpm: 120,
    description: "10부터 1까지 카운트다운",
    tracks: [
        {
            id: "track1",
            name: "코드 트랙",
            isCodeTrack: true,
            blocks: [
                // ob x10 = counter yeoja (counter = 10)
                { type: "ob", time: 0.000, duration: 0.333 },
                { type: "ob", time: 0.333, duration: 0.333 },
                { type: "ob", time: 0.667, duration: 0.333 },
                { type: "ob", time: 1.000, duration: 0.333 },
                { type: "ob", time: 1.333, duration: 0.333 },
                { type: "ob", time: 1.667, duration: 0.333 },
                { type: "ob", time: 2.000, duration: 0.333 },
                { type: "ob", time: 2.333, duration: 0.333 },
                { type: "ob", time: 2.667, duration: 0.333 },
                { type: "ob", time: 3.000, duration: 0.333 },
                { type: "counter", time: 3.333, duration: 0.333 },
                { type: "yeoja", time: 3.667, duration: 0.333 },
                
                // damn counter yeoja (루프 시작)
                { type: "damn", time: 4.500, duration: 0.333 },
                { type: "counter", time: 4.833, duration: 0.333 },
                { type: "yeoja", time: 5.167, duration: 0.333 },
                
                // ah counter yeoja (출력)
                { type: "ah", time: 6.000, duration: 0.333 },
                { type: "counter", time: 6.667, duration: 0.333 },
                { type: "yeoja", time: 7.000, duration: 0.333 },
                
                // ob gangnam ob counter yeoja (counter = counter - 1)
                { type: "ob", time: 8.000, duration: 0.333 },
                { type: "gangnam", time: 8.333, duration: 0.333 },
                { type: "ob", time: 8.667, duration: 0.333 },
                { type: "counter", time: 9.000, duration: 0.333 },
                { type: "yeoja", time: 9.333, duration: 0.333 },
                
                // girl (루프 끝)
                { type: "girl", time: 10.000, duration: 0.333 },
                
                // eee (종료)
                { type: "eee", time: 11.500, duration: 0.333 }
            ]
        }
    ]
};

// ============================================
// 예시 3: 팩토리얼 (4! = 24) - 간소화 버전
// ============================================

const example3FactorialProject = {
    bpm: 120,
    description: "4! = 24 계산 (간소화된 버전)",
    tracks: [
        {
            id: "track1",
            name: "코드 트랙",
            isCodeTrack: true,
            blocks: [
                // n = 4
                { type: "ob", time: 0.000, duration: 0.333 },
                { type: "ob", time: 0.333, duration: 0.333 },
                { type: "ob", time: 0.667, duration: 0.333 },
                { type: "ob", time: 1.000, duration: 0.333 },
                { type: "n", time: 1.333, duration: 0.333 },
                { type: "yeoja", time: 1.667, duration: 0.333 },
                
                // result = 4
                { type: "ob", time: 2.500, duration: 0.333 },
                { type: "ob", time: 2.833, duration: 0.333 },
                { type: "ob", time: 3.167, duration: 0.333 },
                { type: "ob", time: 3.500, duration: 0.333 },
                { type: "result", time: 3.833, duration: 0.333 },
                { type: "yeoja", time: 4.167, duration: 0.333 },
                
                // n = 3 (n - 1)
                { type: "ob", time: 5.000, duration: 0.333 },
                { type: "gangnam", time: 5.333, duration: 0.333 },
                { type: "ob", time: 5.667, duration: 0.333 },
                { type: "n", time: 6.000, duration: 0.333 },
                { type: "yeoja", time: 6.333, duration: 0.333 },
                
                // damn n yeoja (루프 시작)
                { type: "damn", time: 7.500, duration: 0.333 },
                { type: "n", time: 7.833, duration: 0.333 },
                { type: "yeoja", time: 8.167, duration: 0.333 },
                
                // result ingan result result yeoja (result += result, 곱셈 효과)
                { type: "result", time: 9.000, duration: 0.333 },
                { type: "ingan", time: 9.333, duration: 0.333 },
                { type: "result", time: 9.667, duration: 0.333 },
                { type: "result", time: 10.000, duration: 0.333 },
                { type: "result", time: 10.333, duration: 0.333 },
                { type: "yeoja", time: 10.667, duration: 0.333 },
                
                // ob gangnam ob n yeoja (n = n - 1)
                { type: "ob", time: 11.500, duration: 0.333 },
                { type: "gangnam", time: 11.833, duration: 0.333 },
                { type: "ob", time: 12.167, duration: 0.333 },
                { type: "n", time: 12.500, duration: 0.333 },
                { type: "yeoja", time: 12.833, duration: 0.333 },
                
                // girl (루프 끝)
                { type: "girl", time: 13.500, duration: 0.333 },
                
                // ah result yeoja (결과 출력)
                { type: "ah", time: 14.500, duration: 0.333 },
                { type: "result", time: 15.167, duration: 0.333 },
                { type: "yeoja", time: 15.500, duration: 0.333 },
                
                // eee (종료)
                { type: "eee", time: 17.000, duration: 0.333 }
            ]
        }
    ]
};

// ============================================
// 트랙 데이터 -> UI 블록 생성 함수
// ============================================

/**
 * 트랙 데이터를 기반으로 UI 블록 생성
 * @param {RoroProject} project - 프로젝트 데이터
 * @param {Function} createBlockFn - createBlock(track, type, time) 함수
 */
function loadProjectToUI(project, createBlockFn) {
    const bpmInput = document.getElementById('bpmInput');
    if (bpmInput) {
        bpmInput.value = project.bpm;
    }
    
    project.tracks.forEach(track => {
        const trackEl = document.getElementById(track.id);
        if (!trackEl) return;
        
        track.blocks.forEach(block => {
            // 변수명 블록(예: result, counter, n)은 ob로 처리하거나 
            // 시스템에서 처리할 수 있는 방식으로
            const blockType = ['ob', 'yeoja', 'ingan', 'gangnam', 'ah', 'damn', 'girl', 'eee', 'sexy', '0+0'].includes(block.type) 
                ? block.type 
                : 'ob'; // 변수명은 ob로 대체하거나 별도 처리
            
            createBlockFn(trackEl, blockType, block.time);
        });
    });
}

/**
 * 코드 문자열을 트랙 데이터로 변환
 * @param {string} code - RoRo 코드 문자열
 * @param {number} bpm - BPM
 * @returns {RoroProject} 프로젝트 데이터
 */
function codeToTrackData(code, bpm = 120) {
    const tokens = code.trim().split(/\s+/);
    const blocks = [];
    let currentTime = 0;
    let lastToken = null;
    
    const beatDuration = 60 / bpm;
    
    tokens.forEach((token, index) => {
        const duration = getDuration(token, bpm);
        
        // 사운드 재생 규칙 적용
        if (token === 'ob') {
            // ob는 반복적으로 박자마다
            blocks.push({
                type: token,
                time: currentTime,
                duration: duration
            });
            currentTime += duration;
            
        } else if (token === 'yeoja') {
            // yeoja는 직전 블록이 ob가 아니면 바로 붙임
            if (lastToken !== 'ob') {
                currentTime -= duration; // 간격 제거
            }
            blocks.push({
                type: token,
                time: currentTime,
                duration: duration
            });
            currentTime += duration;
            
        } else if (token === 'ah') {
            // ah는 앞뒤로 한 박자씩 띄움
            currentTime += beatDuration * 0.5;
            blocks.push({
                type: token,
                time: currentTime,
                duration: duration
            });
            currentTime += duration;
            currentTime += beatDuration * 0.5;
            
        } else if (token === 'eee') {
            // eee는 한 박자 띄우고
            currentTime += beatDuration;
            blocks.push({
                type: token,
                time: currentTime,
                duration: duration
            });
            currentTime += duration;
            
        } else if (['ingan', 'gangnam', 'damn', 'girl'].includes(token)) {
            // 연산자/제어문은 일반 간격
            blocks.push({
                type: token,
                time: currentTime,
                duration: duration
            });
            currentTime += duration;
            
        } else {
            // 변수명 등 기타 토큰 (ob로 대체하여 배치)
            blocks.push({
                type: 'ob', // 변수명은 ob 사운드로
                time: currentTime,
                duration: duration,
                originalToken: token // 원본 토큰 정보 보존
            });
            currentTime += duration;
        }
        
        lastToken = token;
    });
    
    return {
        bpm: bpm,
        tracks: [
            {
                id: 'track1',
                name: '코드 트랙',
                isCodeTrack: true,
                blocks: blocks
            }
        ]
    };
}

// ============================================
// 예시 코드 문자열
// ============================================

const EXAMPLE_CODES = {
    add: `ob ob ob ingan ob ob ob ob ob result yeoja ah result yeoja eee`,
    countdown: `ob ob ob ob ob ob ob ob ob ob counter yeoja damn counter yeoja ah counter yeoja ob gangnam ob counter yeoja girl eee`,
    factorial: `ob ob ob ob n yeoja ob ob ob ob result yeoja ob gangnam ob n yeoja damn n yeoja result ingan result result result yeoja ob gangnam ob n yeoja girl ah result yeoja eee`
};

// ============================================
// 내보내기
// ============================================

export {
    // 데이터구조
    example1AddProject,
    example2CountdownProject,
    example3FactorialProject,
    
    // 함수
    loadProjectToUI,
    codeToTrackData,
    getDuration,
    getBeatDuration,
    get16thDuration,
    
    // 상수
    EXAMPLE_CODES,
    DEFAULT_BPM,
    BLOCK_DURATION
};

// 브라우저 콘솔에서 테스트용
if (typeof window !== 'undefined') {
    window.RoroTrackExamples = {
        example1: example1AddProject,
        example2: example2CountdownProject,
        example3: example3FactorialProject,
        codeToTrackData,
        loadProjectToUI,
        EXAMPLE_CODES
    };
    
    console.log('[RoRo Track Examples] 트랙 예시 데이터가 로드되었습니다.');
    console.log('사용법: RoroTrackExamples.example1, RoroTrackExamples.codeToTrackData(...)');
}
