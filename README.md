# 🎵 RoRo-Lang

RoRo-Lang은 음악 편집 프로그램(DAW) 인터페이스를 차용한 독특한 방식의 난해한 프로그래밍 언어(Esolang) 개발 환경입니다.

## 🚀 개념

이 프로젝트는 DAW 형태의 인터페이스에서 코드를 작성하고 실행합니다.

- **Track 1 (LOGIC_CORE)**: 실제 코드로 해석되는 메인 트랙입니다.
- **Track 2~5**: 음악적 완성도를 높이기 위한 사운드 레이어입니다. 코드 실행에는 영향을 주지 않습니다.

## 📐 언어 문법 (Token Count 규칙)

모든 문장은 `yeoja` 블록으로 끝나며, 명령어(`ah`, `damn`)를 제외한 내부 단어의 개수에 따라 역할이 결정됩니다.

| 단어 개수 | 문장 형태 | 의미 |
| :--- | :--- | :--- |
| **0개** | `ah yeoja` | **기본 변수(yeoja)**의 값을 출력 |
| **1개** | `[값] yeoja` | 값을 **기본 변수**에 저장 |
| **2개** | `[값] [대상] yeoja` | 값을 **대상 변수**에 저장 |
| **3개** | `[값1] [연산] [값2] yeoja` | 연산 결과를 **기본 변수**에 저장 |
| **4개** | `[값1] [연산] [값2] [대상] yeoja` | 연산 결과를 **대상 변수**에 저장 |

- **연산자**: `ingan` (+), `gangnam` (-)
- **명령어**: `ah` (출력), `damn` (루프 시작), `girl` (루프 끝), `eee` (종료)
- **변수 종류**: `sexy`, `ingan`, `gangnam` 및 기본 변수 `yeoja`

---

## 🎬 예시 코드

### 예시 1: 더하기 (3 + 5 = 8)
```
ob ob ob ingan ob ob ob ob ob sexy yeoja
ah sexy yeoja
eee
```

### 예시 2: 카운트다운 (10 → 1 출력)
```
ob ob ob ob ob ob ob ob ob ob sexy yeoja
damn sexy yeoja
    ah sexy yeoja
    sexy gangnam ob sexy yeoja
girl
eee
```

### 예시 3: 4-4 변수 저장 후 변수+변수 (0+0)
```
ob ob ob ob gangnam ob ob ob ob sexy yeoja
ob ob ob ob gangnam ob ob ob ob ingan yeoja
sexy ingan ingan yeoja
ah yeoja
eee
```

---

## 🛠️ 사용법 (Editor Tips)

1. **블록 배치**: 좌측 패널에서 블록을 트랙으로 드래그 앤 드롭합니다.
2. **이동**: 블록을 잡아 트랙 간 또는 시간 축으로 이동시킵니다.
3. **다중 선택**: `Shift` + 드래그로 영역 내 블록들을 한 번에 선택합니다.
4. **개별 선택**: `Ctrl` + 클릭으로 선택 목록을 편집합니다.
5. **복제 (Duplicate)**: 
   - `Ctrl + D`: 선택된 블록들을 바로 옆으로 복제합니다.
   - `Alt + 드래그`: 선택된 블록들을 복제하여 마우스로 잡은 채 이동합니다.
6. **자르기 (Split)**: `Alt + 클릭` (드래그 없이) 또는 우클릭 메뉴를 사용합니다. (제대로 작동 안함 😢) 
7. **삭제**: `Delete`/`Backspace` 키 또는 우클릭 메뉴를 사용합니다.

## 🏁 실행 방법

### 요구사항
- Python 3.x (Anaconda 권장)

### 서버 시작
```powershell
C:\Users\gwangjin\AppData\Local\anaconda3\python.exe server.py
```
이후 브라우저에서 **http://localhost:8000** 에 접속하세요.

---

## 🎵 사운드 설정

`sounds/` 폴더 내에 각 키워드에 해당하는 `.WAV` 파일을 배치하여 나만의 프로그래밍 사운드셋을 완성할 수 있습니다.
- 필수 파일: `ob.WAV`, `yeoja.WAV`, `ingan.WAV`, `gangnam.WAV`, `sexy.WAV`, `ah.WAV`, `damn.WAV`, `girl.WAV`, `eee.WAV`

---

## 📄 라이선스
GPLv3

