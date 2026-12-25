// 한국어(기본) / English + 데모용 "사전 준비된 예시"
window.I18N = {
  ko: {
    appName: "송 서전", tagline: "파형을 드래그해 그 구간만 고치는 곡 편집기", open: "내 오디오 열기", apiKey: "API 키", demoBadge: "데모 · 사전 준비된 예시", undo: "실행 취소", redo: "다시 실행", xWav: "WAV 저장", xLrc: "가사 LRC",
    hint: "파형을 드래그하면 마디 단위로 구간이 잡힙니다. 양 끝을 끌어 조절하고, 오른쪽 끝의 ⟷ 손잡이를 당기면 곡이 길어집니다(최대 5:00). 스페이스바로 재생.",
    loop: "이 구간 반복 듣기", loopOff: "반복 끄기", selAll: "전체 선택", noSel: "구간을 드래그해 선택하세요", bars: "{a}–{b}마디", secs: "{t}초",
    tGraft: "구간 교체", tGenre: "장르 전환", tLyric: "가사 수정", tExtend: "연장", tCut: "자르기",
    planPh: "이 구간을 어떻게 바꿀까요? 예: 더 벅차게, 드럼을 세게", planChips: ["새 멜로디로", "간주로 바꿔 줘", "잔잔하게", "점점 커지게", "드럼만 남겨 줘", "더 크게 터뜨려 줘"], graft: "이 구간만 교체",
    note_rule: "API 키 없음: 규칙 엔진이 요청을 해석합니다.", note_ai: "Gemini({m})가 수술 계획을 세웁니다.", note_demo: "데모: 사전 준비된 예시 계획을 보여 줍니다(실시간 AI 아님).",
    takeT: "교체한 구간을 비교해 보세요", takeA: "원본", takeB: "새 테이크 1", takeC: "새 테이크 2", keep: "이걸로 봉합", src_rule: "규칙 엔진", src_ai: "Gemini", src_demo: "사전 준비된 예시",
    scSel: "선택 구간만", scAll: "곡 전체", genreNote: "템포와 가사는 그대로 두고 악기, 드럼, 코드 진행을 바꿉니다.", genreRec: "녹음된 오디오는 장르 자체를 바꿀 수 없어서, 고른 장르의 드럼·베이스를 원음 위에 덧입힙니다.",
    lyrEmpty: "이 곡에는 가사가 없습니다. 아래 칸에 적으면 그 마디에서 보컬 신스가 노래합니다.", addLn: "가사 추가", suggest: "제안", altNone: "제안을 받지 못했어요", altKey: "이 줄의 제안은 API 키가 필요합니다. 직접 고치면 바로 반영돼요.", lnPh: "가사 입력",
    extHelp: "엔딩은 그대로 두고 그 앞에 새 구간을 이어 붙입니다. 파형 오른쪽 끝을 직접 당겨도 됩니다.", extGo: "이 길이로", extLyr: "새 구간에 가사도 넣기", extMax: "최대 5분입니다",
    del: "잘라내기", dup: "복제", sil: "무음으로", cutHelp: "잘라낸 자리는 마디 경계에서 짧은 크로스페이드로 이어집니다.",
    recT: "수술 기록", h_new: "기본 곡", h_open: "오디오 열기: {f}", h_graft: "교체: {x}", h_genre: "장르: {x}", h_lyric: "가사: {x}", h_ext: "길이 {x}", h_del: "잘라내기", h_dup: "복제", h_sil: "무음", h_title: "제목 변경", rendered: "{t}마디 중 {n}조각만 새로 합성",
    busy: "봉합 중 {a}/{b}", mastering: "마스터링 중", analyzing: "박자와 코드 분석 중", upTitle: "박자를 확인해 주세요", upTxt: "{f} · {d}초. 추정한 값이라 틀릴 수 있어요. 알고 있는 BPM이 있으면 고쳐 주세요.", upHelp: "파일은 서버로 올라가지 않고 이 브라우저에서만 처리됩니다. 직접 만들었거나 편집할 권리가 있는 음원만 사용하세요.", upGo: "수술 시작", keyL: "조성", badFile: "오디오를 읽지 못했어요", tooLong: "5분까지만 불러왔어요",
    sect: { intro: "인트로", verse: "벌스", chorus: "후렴", bridge: "브리지", inter: "간주", outro: "아웃트로", rec: "녹음", graft: "이식" }, major: "장조", minor: "단조", saved: "{f} 저장했어요", err: "오류: ", needKey: "API 키가 필요합니다", dunno: "요청을 해석하지 못해 새 멜로디로 바꿨어요",
    foot: "API 키는 이 브라우저(localStorage)에만 저장되고, 오디오 파일은 어디로도 전송되지 않습니다. 보컬 신스는 모음을 흉내 낼 뿐 가사를 또렷이 발음하지 않습니다.",
    keyTitle: "Gemini API 키 설정", keyHelp: "Google AI Studio(aistudio.google.com) → Get API key에서 발급합니다. 키가 없어도 모든 편집 도구를 규칙 엔진으로 쓸 수 있어요. 오디오 자체는 Gemini로 보내지 않습니다.", model: "모델", m0: "기본 · 빠름", m1: "최고 성능", m2: "가벼움", custom: "직접 입력…", cancel: "취소", save: "저장", keyOk: "저장했어요", handle: "당겨서 연장",
  },
  en: {
    appName: "Song Surgeon", tagline: "Drag on the waveform, change only that part", open: "Open audio", apiKey: "API key", demoBadge: "Demo · prepared", undo: "Undo", redo: "Redo", xWav: "Save WAV", xLrc: "Lyrics LRC",
    hint: "Drag on the waveform to select whole bars, adjust either edge, or pull the ⟷ handle at the right end to make the song longer (up to 5:00). Space plays.",
    loop: "Loop this part", loopOff: "Stop loop", selAll: "Select all", noSel: "Drag to select a part", bars: "Bars {a}–{b}", secs: "{t} s",
    tGraft: "Replace", tGenre: "Genre", tLyric: "Lyrics", tExtend: "Extend", tCut: "Cut",
    planPh: "How should this part change? e.g. more soaring, heavier drums", planChips: ["New melody", "Make it an interlude", "Calmer", "Build up gradually", "Drums only", "Make it bigger"], graft: "Replace only this part",
    note_rule: "No API key: a rule engine reads your request.", note_ai: "Gemini ({m}) writes the surgery plan.", note_demo: "Demo: shows prepared example plans, not live AI.",
    takeT: "Compare the replaced part", takeA: "Original", takeB: "New take 1", takeC: "New take 2", keep: "Stitch this in", src_rule: "Rule engine", src_ai: "Gemini", src_demo: "Prepared example",
    scSel: "Selection only", scAll: "Whole song", genreNote: "Keeps tempo and lyrics; changes instruments, drums and chords.", genreRec: "A recording cannot change genre itself, so drums and bass in the chosen style are layered over the original.",
    lyrEmpty: "This song has no lyrics. Type a line below and the vocal synth sings it from that bar.", addLn: "Add lyric", suggest: "Suggest", altNone: "No suggestions came back", altKey: "Suggestions for this line need an API key. Your own edits apply right away.", lnPh: "Type a lyric",
    extHelp: "Keeps the ending and adds new parts before it. You can also pull the right end of the waveform.", extGo: "Set length", extLyr: "Add lyrics to the new part", extMax: "Five minutes is the maximum",
    del: "Cut out", dup: "Duplicate", sil: "Silence", cutHelp: "Cuts are joined at bar lines with a short crossfade.",
    recT: "Surgery record", h_new: "Built-in song", h_open: "Opened audio: {f}", h_graft: "Replaced: {x}", h_genre: "Genre: {x}", h_lyric: "Lyric: {x}", h_ext: "Length {x}", h_del: "Cut out", h_dup: "Duplicated", h_sil: "Silenced", h_title: "Renamed", rendered: "{n} new pieces synthesized of {t} bars",
    busy: "Stitching {a}/{b}", mastering: "Mastering", analyzing: "Finding beat and chords", upTitle: "Check the beat", upTxt: "{f} · {d} s. These are estimates and can be wrong. Fix the BPM if you know it.", upHelp: "The file stays in this browser and is never uploaded. Use only audio you made or have the right to edit.", upGo: "Start surgery", keyL: "Key", badFile: "Could not read that audio", tooLong: "Loaded the first five minutes",
    sect: { intro: "Intro", verse: "Verse", chorus: "Chorus", bridge: "Bridge", inter: "Interlude", outro: "Outro", rec: "Recording", graft: "Graft" }, major: "major", minor: "minor", saved: "Saved {f}", err: "Error: ", needKey: "An API key is required", dunno: "Could not read the request, so it got a new melody",
    foot: "Your API key stays in this browser (localStorage) and audio files are never sent anywhere. The vocal synth imitates vowels; it does not pronounce lyrics clearly.",
    keyTitle: "Gemini API key", keyHelp: "Get one at Google AI Studio (aistudio.google.com) → Get API key. Every tool also works without a key through the rule engine. Audio itself is never sent to Gemini.", model: "Model", m0: "default, fast", m1: "most capable", m2: "light", custom: "Custom…", cancel: "Cancel", save: "Save", keyOk: "Saved", handle: "Pull to extend",
  },
};
/* 데모: Gemini 응답과 같은 형식으로 손으로 준비한 예시(실시간 생성 아님) */
window.DEMO = {
  plans: [
    { re: /벅차|터뜨|크게|세게|bigger|soar|heav/i, ko: "록 드럼과 기타로 에너지를 끝까지 올리고, 가사도 문을 여는 장면으로 바꿨어요.", en: "Rock drums and guitar at full energy, with new lyrics about opening the door.", genre: "rock", energy: 1, lines: { ko: ["문을 활짝 열어 둘게 지금", "맨발로 뛰어와도 괜찮아", "길을 잃은 밤을 다 모아서", "아침 하나로 만들 테니까"], en: ["I will throw the door wide open now", "You can run to me with both feet bare", "I will gather every night we lost", "Turn them all into a single dawn"] }, melody: [[4, 5, 7, 7, 8, 9, 8, 7], [5, 7, 8, 7, 5, 4, 5, 4]] },
    { re: /간주|interlude/i, ko: "보컬을 비우고 로파이 간주로 숨을 고르게 했어요.", en: "Vocals step out for a lo-fi interlude.", genre: "lofi", energy: 0.5, instrumental: true },
    { re: /잔잔|calm/i, ko: "피아노만 남긴 것처럼 비워서 다음 후렴이 더 커 보이게 했어요.", en: "Stripped back to piano so the next chorus feels bigger.", genre: "ballad", energy: 0.36, keepMelody: true },
  ],
  alts: { ko: { "새벽 세 시 냉장고가 노래해": ["새벽 세 시 시계만 또박또박", "잠 못 든 밤 냉장고가 웅웅대", "새벽 세 시 달빛이 싱크대에"], "괜찮아 천천히 와도 돼": ["괜찮아 돌아서 와도 돼", "서두르지 마 기다릴게", "늦어도 돼 여기 있을게"] }, en: { "Three a.m. the fridge begins to sing": ["Three a.m. the clock is counting me", "Moonlight fills the sink at three a.m.", "Can't sleep so I hum along the fridge"], "It is fine to take your time and come": ["It is fine to take the longer way", "Do not rush I'm waiting here for you", "Late is fine I will be here all night"] } },
  ext: { ko: ["먼동이 트면 컵을 씻고", "젖은 편지를 창에 말려", "네가 올 길에 불을 하나", "끄지 않고서 기다릴게"], en: ["When the dawn arrives I wash the cup", "Dry the letter on the window glass", "Leave a little light along the road", "I will never turn it off till then"] },
};
