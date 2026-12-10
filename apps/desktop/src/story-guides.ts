import { storyChapterDescriptions, storyChapterMarks, storyChapterUserGuides } from "./story-chapter-user-base";

export type StoryGuideStep = { objective: string; guide: string; count?: number; images?: string[] };
export type StoryGuideSource = { title: string; url: string };
export { storyChapterDescriptions, storyChapterMarks };

// Korean milestone checklists and paraphrased walkthroughs, organized using the project
// owner's "스토리 퀘스트.md" reference articles and verified against the English Wiki.
export const storyChapterGuides: Record<string, StoryGuideStep[]> = {
  Tour: [
    { objective: "Ground Zero에서 탈출하고 Therapist와 대화", guide: "튜토리얼에서 Ground Zero의 Klimov Street 출구로 탈출한 뒤 Therapist에게 말을 겁니다. Therapist 메뉴에서 250,000루블을 전달하면 Streets of Tarkov가 열립니다." },
    { objective: "Interchange 정찰 후 Ragman에게 보고", guide: "Interchange에서 생존 탈출하거나 총 3회 방문한 뒤 Ragman에게 정찰 결과를 보고합니다. 이후 Skier와 Customs가 열립니다." },
    { objective: "Customs 정찰 및 건축 자재 5개 제출", guide: "Customs에서 생존 탈출하거나 총 3회 방문하고, 인레이드 건축 자재 5개를 Skier에게 제출합니다." },
    { objective: "Factory 정찰 및 무기 2개 제출", guide: "Factory에서 생존 탈출하거나 총 3회 방문한 뒤 인레이드 무기 2개를 Mechanic에게 제출합니다." },
    { objective: "Woods 임무와 Terminal 연락 확인", guide: "Woods에서 대상 3명을 처치하고 생존 탈출 또는 3회 방문 조건을 채웁니다. 다음으로 Shoreline 남동쪽 Terminal 앞 감시탑 인터콤을 사용해 주둔군에 연락합니다." },
    { objective: "Reserve와 Lighthouse 이용 권한 확보", guide: "Shoreline 생존 탈출 또는 3회 방문, PMC 인식표 5개를 Prapor에게 제출해 Reserve를 엽니다. 제공한 한국어 Tour 공략에는 Mechanic에게 8,000달러를 전달해 Lighthouse를 여는 것으로 정리되어 있습니다." },
    { objective: "The Lab 조사 및 탈출 경로 확인", guide: "Streets 또는 Factory에서 The Lab으로 환승할 때 Labs 출입 카드가 필요합니다. 관리 사무실 O21(2층), 서버실(1층 격납고 옆), 하수 배수로 탈출 경로를 조사합니다. 경로 조사는 생존 탈출이 필요하지 않습니다." },
  ],
  "Falling Skies": [
    { objective: "Woods 추락 지점과 Prapor 조사", guide: "Woods 동쪽의 추락한 비행기를 찾고 Prapor에게 보고합니다. 추가 조사는 Prapor LL2가 필요하며, 일부 에디션은 이 조건을 건너뜁니다." },
    { objective: "상인들에게 비행기 정보를 확인", guide: "Prapor, Therapist, Skier, Mechanic, Jaeger와 차례로 대화합니다. Therapist에게 2,000달러를 주는 선택 임무를 하면 Shoreline SUV 위치를 알려줍니다." },
    { objective: "Shoreline SUV에서 플래시 드라이브 회수", guide: "Tunnel 출구 옆 G-Wagon 운전석 발판에서 인레이드 플래시 드라이브를 회수해 Prapor에게 전달합니다." },
    { objective: "비행 기록 장치를 회수해 Shoreline에 숨기기", guide: "Prapor가 다음 연락을 하면 Woods의 추락한 비행기 잔해에서 기록 장치를 회수합니다. Shoreline의 Scav 섬에 있는 낚시꾼 집으로 가져가 안쪽 왼편의 부서진 모서리에 숨깁니다. 이어서 공구 세트 2개, 충전지 3개, PCB 5개를 인레이드로 준비합니다." },
    { objective: "승무원 기록과 보안 플래시 드라이브 전달", guide: "다음 연락을 기다린 뒤 Shoreline 지역위원장 집을 방문합니다. 두 물품 모두 안쪽 방에 있으며, 승무원 기록은 뒤집힌 침대 매트리스 아래, Elektronik의 보안 플래시 드라이브는 깨진 접시가 놓인 책상 위에서 찾습니다. 둘 다 Prapor에게 전달합니다." },
    { objective: "장갑 케이스 회수 및 분기 선택", guide: "Woods 비행기 조종석 뒤에서 장갑 케이스를 찾습니다. 선택 단서인 Mr. Kerman의 메모는 조종석 좌석에 있습니다. 케이스를 보유할지 Prapor에게 넘길지에 따라 The Ticket과 Boreas의 진행 및 보상이 달라지므로 이 단계에서 경로를 결정하세요." },
  ],
  "The Ticket": [
    { objective: "정보 센터 1단계 건설 후 Mr. Kerman과 대화", guide: "은신처 Intelligence Center 1을 준비하고 노트북 화면에서 Mr. Kerman과 대화합니다. 연락 대기 후 Prapor 및 Mr. Kerman과 다시 대화해 경로를 시작합니다." },
    { objective: "장갑 케이스 선택에 맞는 분기 진행", guide: "Falling Skies에서 케이스를 Prapor에게 넘겼는지 보유했는지에 따라 Lightkeeper 지원 경로와 Prapor 경로가 갈립니다. 이 앱의 엔딩 경로 선택에서 목표 엔딩을 먼저 확인하세요." },
    { objective: "선택한 결말의 증거·상인·은신처 조건 수행", guide: "Savior 경로는 Mr. Kerman에게 주요 증거 9개 중 8개를 전달해야 합니다. 확인 대화를 마치면 추가 증거 전달이 막힐 수 있습니다. Lightkeeper, Fence, BTR Driver, 상인 평판 및 은신처 조건은 선택한 결말별로 다릅니다." },
    { objective: "RFID 장비와 Terminal 진입 준비", guide: "분기에 따라 Mechanic의 도움, RFID 암호화 장비와 제작, Prapor의 현금 또는 시간 제한 임무, Terminal 통행 물품이 필요합니다. 주요 선택 대화 전에는 경로 안내의 되돌릴 수 없는 선택 경고를 확인하세요." },
    { objective: "Terminal을 통과해 선택한 결말 완료", guide: "Shoreline Terminal 인터콤에서 허가를 확인하고 제한 구역의 규칙을 지킵니다. Pier 진입 후 Zubr 보트까지 제한 시간 안에 도달하면 결말이 진행됩니다." },
  ],
  Batya: [
    { objective: "Bogatyr 분대의 흔적을 찾아 Batya 시작", guide: "세관 신골조, Shoreline 리조트 탱크 근처, Reserve 돔을 방문하거나 Customs·Woods의 Bogatyr 부대 마크를 확보합니다. 문서의 공략자는 Customs 변전소(라디오 타워)에서 마크를 얻었습니다. 획득 후 도감에서 확인하고 Jaeger와 대화합니다." },
    { objective: "Ryabina 전초기지에서 보고서와 부적 확보", guide: "Woods 제재소 북쪽 Ryabina 전초기지를 찾습니다. 야영지의 보고서를 읽고 저격 지점의 Strelets 부적을 확보해 퀘스트 보관함으로 옮기세요." },
    { objective: "Carousel 전초기지에서 개인 기록 조사", guide: "Interchange Carousel 전초기지에서 Bogatyr 분대의 메모와 개인 소지품을 찾고 Strelets와 Taran의 행적을 확인합니다." },
    { objective: "Gnezdo 전초기지 조사 및 분대 운명 확인", guide: "Interchange의 Gnezdo 전초기지를 조사하고 분대 기록과 지휘관 관련 단서를 모아 매복 위치와 분대에 일어난 일을 확인합니다." },
  ],
  "Accidental Witness": [
    { objective: "Customs 기숙사 앞 차량과 Kozlov의 방 조사", guide: "기숙사 안뜰의 낙서 차량을 조사한 뒤 2층 기숙사 110호 문에 붙은 쪽지를 읽습니다. 방에 들어가려면 Dorm room 110 key가 필요합니다." },
    { objective: "Streets 아파트에서 Skier의 공범 단서 확보", guide: "Zmeisky 3 아파트 열쇠로 7호실에 들어가 문서 4종을 찾아 읽습니다. 아이템은 방 안 여러 위치에 나타날 수 있습니다." },
    { objective: "Anastasia와 Pasha 관련 단서 조사", guide: "Skier와 대화한 다음 Chekannaya 13의 아파트와 우편함을 조사합니다. Customs 기숙사 옆 매복 지점에서 Pasha의 쪽지도 찾습니다." },
    { objective: "Reshala의 은신처 조사", guide: "Customs 벙커하우스 열쇠로 안에 들어가 벽과 의자에 있는 쪽지 3개를 확보합니다. 필요하면 Reshala의 은신처 접근 단서도 먼저 확인합니다." },
    { objective: "Shoreline에서 Kozlov의 증거 회수", guide: "Shoreline 서쪽 마을 동쪽의 3번 집 앞 화단에서 오디오테이프를 찾아 듣습니다. 선택 단서인 신문 스크랩도 집 안에서 확인할 수 있습니다." },
  ],
  "Blue Fire": [
    { objective: "Item 1156 단서 쪽지를 읽고 Mechanic에게 문의", guide: "Woods 또는 Interchange의 EMERCOM 자료, 혹은 Labyrinth의 prototype weapon 구역에서 관련 쪽지를 찾아 읽습니다. Mechanic 메뉴에서 EMP 폭발을 물어봅니다." },
    { objective: "장치 파편 회수 및 전달", guide: "Streets의 LexOs 자동차 매장 2층 폐쇄 구역 또는 Chekannaya 13 표시된 방에서 파편을 찾습니다. LexOs 경로는 Car dealership closed section key, 표시방 경로는 Mysterious room marked key가 필요합니다. LexOs 안에는 지뢰가 있으니 조심하고, 파편을 Mechanic에게 전달합니다." },
    { objective: "The Lab 서버실에 해킹 장치 설치", guide: "Mechanic에게 Local network hacking device를 받아 The Lab 1층 서버실의 지정 위치에 설치합니다. Boreas에서 이미 설치했다면 자동 완료될 수 있습니다." },
    { objective: "Item 1156 파편 처리 선택", guide: "Mechanic과 대화한 뒤 파편을 보유하거나 Mechanic에게 넘길 수 있습니다. 보유 시 관련 업적, 전달 시 보상이 달라지는 분기입니다." },
    { objective: "Rus 우체국과 차량에서 추가 단서 확보", guide: "Ground Zero, Lighthouse 또는 Lab에서 Item 1156 메모를 찾고 Rus Post 우체국 및 Rus Post 차량을 조사해 청사진을 확보합니다." },
  ],
  Boreas: [
    { objective: "Woods 장비를 수리하고 Lighthouse 문서 확보", guide: "Mechanic에게 신호를 물은 뒤 Woods Scav 벙커의 장비를 Toolset으로 수리합니다. Lighthouse 북쪽 화물 야적장 창고에서 Paradigm Shipping 지시서를 읽고 Mechanic에게 보고합니다." },
    { objective: "Icebreaker 이동 경로와 비용 분기 선택", guide: "Falling Skies 케이스 선택 및 The Price of Independence·Choose Your Friends Wisely 완료 여부에 따라 Prapor 또는 밀수꾼 경로가 달라집니다. 위키의 분기 안내와 필요한 제출품을 먼저 확인하세요." },
    { objective: "Icebreaker 엔진실과 상부 갑판 진입", guide: "배의 엔진실 접근 키카드와 SZ-1 폭약을 준비합니다. 잠긴 문과 사슬을 통과하고 6층 암호문을 확보해 코드 3-1-2-2-2-0으로 상부 갑판에 진입합니다." },
    { objective: "선장 구조 및 C-1 구획 자료 수색", guide: "조타실까지 올라가 선장을 확인하고 C-1 키카드로 구획을 엽니다. 선반·작업대·서버의 데이터를 조사한 뒤 Mechanic에게 디코딩을 맡깁니다." },
    { objective: "데이터 분석과 과학자 대피 지원", guide: "위성 모듈 3개, 서버 RAM 4개, 암호 프로세서 2개를 인레이드로 제출합니다. 이후 과학자와 밀수꾼 관련 후속 목표를 진행하고 BTR Driver에게 구조 결과를 확인합니다." },
  ],
  "The Labyrinth": [
    { objective: "선행 임무를 마치고 Shoreline에서 Labyrinth 시작", guide: "문서의 공략 순서에서는 Shady Contractor, Needle in a Haystack, Hidden Layer 등 미궁 시작 선행 임무를 먼저 진행합니다. Health Resort 서관 지하의 환승 지점을 찾고 Knossos LLC facility key를 준비합니다. Jaeger에게 키카드 수집을 요청한 뒤 연락을 기다려 Labrys access keycard를 받습니다." },
    { objective: "BEAR 분대 흔적과 Item 1156 집결지 조사", guide: "Labyrinth에서 Leshy의 명령서를 찾고 prototype weapon 구역의 Item 1156 집결지를 확인합니다. 이후 고문실 주변에서 분대장과 일기 단서를 조사합니다." },
    { objective: "연구원 시신 5구와 잠긴 관찰실 조사", guide: "연구원 시신 옆의 서로 다른 기록 5개를 모읍니다. 네 번째 기록이 있는 관찰실에는 Observation room key가 필요합니다." },
    { objective: "사무실 테이프를 Jaeger에게 전달", guide: "관찰실 연구원 옆의 오디오테이프를 회수해 듣고 Jaeger에게 전달합니다." },
    { objective: "Shoreline 배수관에서 연구 보고서 확보", guide: "Shoreline 부두 옆 배수관 위치에서 Labyrinth 시설 연구 보고서를 회수해 읽습니다." },
  ],
  "The Unheard": [
    { objective: "정화 관련 쪽지로 챕터 시작", guide: "Streets의 TerraGroup 보안초소 감시실·사무실 또는 레벨 21 이상 Ground Zero 본관 사무실에서 쪽지를 찾아 읽습니다. Ground Zero 위치는 과학 사무실 열쇠가 필요합니다." },
    { objective: "The Lab에서 연료 촉매 및 TerraGroup 자료 조사", guide: "The Lab의 연구실과 O23 사무실 등에서 운송 팩스와 기업 문서를 찾습니다. 여러 목표가 같은 자료를 요구하므로 퀘스트가 활성화된 뒤 관련 문서를 한 번에 모으세요." },
    { objective: "Rzhevsky 차량과 하드 드라이브 조사", guide: "Rzhevsky 차량의 개인 소지품 및 하드 드라이브 자료를 확보하고 대화 기록을 읽습니다. 하드 드라이브 인쇄물은 Intelligence Center 제작이 필요할 수 있습니다." },
    { objective: "A.P.의 Health Resort 방과 저장장치 조사", guide: "The Lab과 Health Resort에서 A.P. 관련 단서를 모은 뒤 개인 물품과 저장장치를 찾습니다. 플래시 드라이브 해독 및 Mechanic 도움 단계가 이어집니다." },
    { objective: "기업 아파트와 숨겨진 방의 문서 조사", guide: "Mechanic에게 필요한 금액과 플래시 드라이브를 전달하고 연락을 기다립니다. 이후 키카드 정보를 갱신해 기업 아파트와 비밀방에 접근하고 문서를 조사합니다." },
  ],
  "They Are Already Here": [
    { objective: "Eye of the World 쪽지를 읽고 피해자 아파트 조사", guide: "Customs 표시된 방, Reserve 표시된 방, Woods 의식 장소 또는 Shoreline 섬의 집에서 쪽지를 찾습니다. Streets에서 cult 피해자 아파트를 조사하고 첫 오디오테이프와 책을 회수합니다." },
    { objective: "Lighthouse·Woods·Shoreline의 표식 장소 조사", guide: "세 지역의 Eye of the World 표식을 따라가 단서를 수집합니다. Lighthouse 샬레 수색 및 피해자의 열쇠 회수 단계도 확인하세요." },
    { objective: "Sordi 통신탑과 Cobalt 시설 접근", guide: "Shoreline의 Sordi 통신탑을 수리하고 Arshavin 키카드를 복구합니다. NGO Cobalt 시설에 들어가 전력과 서버 냉각을 켠 뒤 플래시 드라이브로 데이터를 받습니다." },
    { objective: "ARRS Station 14-4 KORD 조사 및 데이터 회수", guide: "Interchange에서 역을 조사하고 외부 연결을 끊은 다음 백업 설정으로 복구합니다. 역의 전원을 확인하고 데이터가 담긴 플래시 드라이브를 회수합니다." },
    { objective: "Mechanic에게 자료 전달 후 사양서 읽기", guide: "Interchange에서 생존 탈출한 뒤 플래시 드라이브를 Mechanic에게 전달합니다. 마지막으로 핸드북의 ARRS system specifications를 읽습니다." },
  ],
};

Object.assign(storyChapterGuides, storyChapterUserGuides);

export const storyChapterSources: Record<string, StoryGuideSource[]> = {
  Tour: [{ title: "Tour 완료 공략", url: "https://ytyler.tistory.com/518" }],
  "Falling Skies": [
    { title: "추락한 비행기 조사", url: "https://ytyler.tistory.com/493" },
    { title: "비행 기록 장치 회수·배치", url: "https://ytyler.tistory.com/494" },
    { title: "승무원 기록 전달", url: "https://ytyler.tistory.com/504" },
    { title: "장갑 케이스 회수와 선택", url: "https://ytyler.tistory.com/506" },
  ],
  "The Ticket": [
    { title: "장갑 케이스 보유 · 케르만 분기", url: "https://ytyler.tistory.com/531" },
    { title: "장갑 케이스 프라퍼 제출 분기", url: "https://ytyler.tistory.com/569" },
    { title: "Fallen 엔딩", url: "https://ytyler.tistory.com/658" },
    { title: "Debtor 엔딩", url: "https://ytyler.tistory.com/584" },
    { title: "Savior 엔딩 준비", url: "https://ytyler.tistory.com/554" },
    { title: "Savior 터미널 탈출", url: "https://ytyler.tistory.com/555" },
    { title: "Survivor 엔딩", url: "https://ytyler.tistory.com/577" },
  ],
  Batya: [
    { title: "Batya 시작 조건", url: "https://ytyler.tistory.com/496" },
    { title: "Batya 완료 공략", url: "https://ytyler.tistory.com/548" },
  ],
  "Accidental Witness": [
    { title: "Accidental Witness 시작 조건", url: "https://ytyler.tistory.com/499" },
    { title: "Accidental Witness 완료 공략", url: "https://ytyler.tistory.com/512" },
  ],
  "Blue Fire": [
    { title: "Blue Fire 시작 조건", url: "https://ytyler.tistory.com/500" },
    { title: "Blue Fire 완료 공략", url: "https://ytyler.tistory.com/534" },
  ],
  Boreas: [
    { title: "쇄빙선 입장까지", url: "https://ytyler.tistory.com/589" },
    { title: "Boreas 완료 공략", url: "https://ytyler.tistory.com/595" },
  ],
  "The Labyrinth": [{ title: "The Labyrinth 공략", url: "https://ytyler.tistory.com/513" }],
  "The Unheard": [
    { title: "The Unheard 시작 조건", url: "https://ytyler.tistory.com/497" },
    { title: "The Unheard 완료 공략", url: "https://ytyler.tistory.com/538" },
  ],
  "They Are Already Here": [{ title: "They Are Already Here 완료 공략", url: "https://ytyler.tistory.com/540" }],
};
