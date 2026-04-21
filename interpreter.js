export class RoroInterpreter {
    constructor(printFn) {
        this.memory = { "sexy": 0, "ingan": 0, "gangnam": 0, "default": 0 };
        this.print = printFn || console.log;
    }

    // 단일 단어를 값(숫자 또는 변수)으로 변환
    resolveValue(word) {
        if (typeof word === 'number') return { type: 'number', value: word, name: word.toString() };
        if (['sexy', 'ingan', 'gangnam'].includes(word)) {
            return { type: 'variable', value: this.memory[word] || 0, name: word + " yeoja" };
        }
        return { type: 'number', value: 0, name: "0" };
    }

    // 실행된 문장을 다시 RoRo 코드로 변환 (디스플레이용)
    formatRoRo(sentence, verb, terminator) {
        let parts = [];
        if (verb) parts.push(verb);
        sentence.forEach(w => {
            if (typeof w === 'number') {
                for(let k=0; k<w; k++) parts.push('ob');
            } else {
                parts.push(w);
            }
        });
        if (terminator === 'yeoja') parts.push('yeoja');
        return parts.join(' ');
    }

    async run(tokens) {
        this.memory = { "sexy": 0, "ingan": 0, "gangnam": 0, "default": 0 };
        let trace = [];
        
        // 1. ob 연속 묶기 (Pre-processing)
        let words = [];
        for (let i = 0; i < tokens.length; i++) {
            if (tokens[i] === 'ob') {
                let count = 0;
                while (i < tokens.length && tokens[i] === 'ob') { count++; i++; }
                words.push(count);
                i--;
            } else {
                words.push(tokens[i]);
            }
        }

        // 2. 루프 점프 맵 생성
        let jumps = {};
        let tempStack = [];
        for (let i = 0; i < words.length; i++) {
            if (words[i] === 'damn') tempStack.push(i);
            else if (words[i] === 'girl') {
                if (tempStack.length > 0) {
                    let start = tempStack.pop();
                    jumps[start] = i;
                    jumps[i] = start;
                }
            }
        }

        // 3. 실행 루프
        let ptr = 0;
        let opLimit = 0;
        while (ptr < words.length && opLimit < 1000) {
            opLimit++;
            let currentWord = words[ptr];

            // 특수 명령어 (마침표 불필요)
            if (currentWord === 'eee') {
                trace.push({ index: ptr, msg: "[종료] 프로그램을 종료합니다 (eee)" });
                break;
            }
            if (currentWord === 'girl') {
                trace.push({ index: ptr, msg: `[루프] 조건 확인을 위해 회귀합니다 (girl)` });
                ptr = jumps[ptr];
                continue;
            }

            // 마침표(yeoja) 위치 찾기
            let yeojaIdx = ptr;
            while (yeojaIdx < words.length && words[yeojaIdx] !== 'yeoja') {
                if (['eee', 'girl'].includes(words[yeojaIdx])) break;
                yeojaIdx++;
            }

            // 문장 추출 및 분석
            let sentence = words.slice(ptr, yeojaIdx);
            let verb = null;
            if (['ah', 'damn'].includes(sentence[0])) {
                verb = sentence.shift();
            }

            const sourceStr = this.formatRoRo(sentence, verb, words[yeojaIdx]);

            // --- A. 명령어(ah, damn) 처리 ---
            if (verb) {
                const targetWord = sentence.length > 0 ? sentence[0] : 'default';
                const val = (targetWord === 'default') ? 
                            { name: 'yeoja', value: this.memory['default'] } : 
                            this.resolveValue(targetWord);

                if (verb === 'ah') {
                    trace.push({ index: yeojaIdx, msg: `[출력] ${val.name} (${val.value}) (${sourceStr})` });
                } else if (verb === 'damn') {
                    if (val.value === 0) {
                        trace.push({ index: yeojaIdx, msg: `[루프] ${val.name} 가 0이므로 건너뜁니다 (${sourceStr})` });
                        ptr = jumps[ptr] + 1;
                        continue;
                    } else {
                        trace.push({ index: yeojaIdx, msg: `[루프] ${val.name} 가 ${val.value}이므로 진입합니다 (${sourceStr})` });
                    }
                }
            }
            // --- B. 대입 및 연산 처리 (동사 없음) ---
            else if (sentence.length > 0) {
                if (sentence.length === 1) { // [값] yeoja
                    const v = this.resolveValue(sentence[0]);
                    this.memory['default'] = v.value;
                    trace.push({ index: yeojaIdx, msg: `[대입] yeoja에 ${v.name} 저장 (${sourceStr})` });
                } else if (sentence.length === 2) { // [값] [대상] yeoja
                    const v = this.resolveValue(sentence[0]);
                    const dest = sentence[1];
                    this.memory[dest] = v.value;
                    trace.push({ index: yeojaIdx, msg: `[대입] ${dest} yeoja에 ${v.name} 저장 (${sourceStr})` });
                } else if (sentence.length === 3) { // [v1] [op] [v2] yeoja
                    const v1 = this.resolveValue(sentence[0]);
                    const v2 = this.resolveValue(sentence[2]);
                    const res = (sentence[1] === 'ingan') ? v1.value + v2.value : v1.value - v2.value;
                    this.memory['default'] = res;
                    trace.push({ index: yeojaIdx, msg: `[연산] ${v1.name} ${sentence[1]==='ingan'?'+':'-'} ${v2.name} = ${res} → yeoja에 저장 (${sourceStr})` });
                } else if (sentence.length >= 4) { // [v1] [op] [v2] [dest] yeoja
                    const v1 = this.resolveValue(sentence[0]);
                    const v2 = this.resolveValue(sentence[2]);
                    const dest = sentence[3];
                    const res = (sentence[1] === 'ingan') ? v1.value + v2.value : v1.value - v2.value;
                    this.memory[dest] = res;
                    trace.push({ index: yeojaIdx, msg: `[연산] ${v1.name} ${sentence[1]==='ingan'?'+':'-'} ${v2.name} = ${res} → ${dest} yeoja에 저장 (${sourceStr})` });
                }
            }

            ptr = yeojaIdx + 1;
        }
        return trace;
    }
}
