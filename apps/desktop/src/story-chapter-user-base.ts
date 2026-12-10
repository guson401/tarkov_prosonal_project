// Promoted from the current local story editor so clean installs use the same guide baseline.
export const storyChapterDescriptions: Record<string, string> = {
  "Tour": "테라그룹 사무실 공격 뒤 지휘부와 연락이 끊긴 상황에서 그라운드 제로를 탈출하고, 타르코프의 다른 지역으로 나아갈 길을 찾습니다.",
  "Falling Skies": "숲에 추락한 비행기의 흔적과 비행 기록 장치를 조사하며, 사고에 얽힌 인물과 중요한 물자를 추적합니다.",
  "The Ticket": "타르코프를 빠져나갈 단서를 쫓고, 핵심 인물들과의 선택을 통해 이야기의 결말로 이어지는 길을 결정합니다.",
  "Batya": "타르코프에 투입된 BEAR 특수부대 보가티르 분대의 흔적을 찾아 그들의 임무와 행방을 조사합니다.",
  "Accidental Witness": "기숙사 앞 차량에 남겨진 협박 문구에서 시작해 코즐로프와 여러 인물의 채무, 행방, 사건의 증거를 추적합니다.",
  "Blue Fire": "도시를 덮친 강력한 EMP의 정체와 배후를 조사하고, 테라그룹의 Item 1156 관련 기술을 추적합니다.",
  "Boreas": "봉쇄된 핀란드만의 핵 추진 쇄빙선 보레아스를 조사해 선박과 화물, 승무원에게 무슨 일이 있었는지 밝혀냅니다.",
  "The Labyrinth": "헬스 리조트 지하에 숨겨진 테라그룹 시설을 조사하고, 그곳에서 BEAR 분대와 연구원들에게 일어난 일을 알아냅니다.",
  "The Unheard": "테라그룹 문서에 적힌 ‘정화’와 연료 촉매의 단서를 따라가며, The Unheard의 계획과 타르코프에서의 역할을 조사합니다.",
  "They Are Already Here": "기이한 상징과 컬티스트의 흔적을 여러 지역에서 추적하고, Eye of the World와 ARRS 시설의 비밀을 조사합니다."
};

export const storyChapterMarks: Record<string, string> = {
  "Tour": "/images/story-chapters/tour/chapter-mark.webp",
  "Falling Skies": "/images/story-chapters/falling-skies/chapter-mark.webp",
  "The Ticket": "/images/story-chapters/the-ticket/chapter-mark.webp",
  "Batya": "/images/story-chapters/batya/chapter-mark.webp",
  "Accidental Witness": "/images/story-chapters/accidental-witness/chapter-mark.webp",
  "Blue Fire": "/images/story-chapters/blue-fire/chapter-mark.webp",
  "Boreas": "/images/story-chapters/boreas/chapter-mark.webp",
  "The Labyrinth": "/images/story-chapters/the-labyrinth/chapter-mark.webp",
  "The Unheard": "/images/story-chapters/the-unheard/chapter-mark.webp",
  "They Are Already Here": "/images/story-chapters/they-are-already-here/chapter-mark.webp"
};

export const storyChapterUserGuides: Record<string, { objective: string; guide: string; count?: number; images?: string[] }[]> = {
  "Tour": [
    {
      "objective": "Ground Zero에서 탈출하기",
      "guide": "튜토리얼을 따라 그라운드 제로 탈출하기"
    },
    {
      "objective": "테라피스트와 대화 후 25만 루블 건네기",
      "guide": "테라피스트와  대화 후 25만 루블을 건네기(타르코프 시내 맵 해금)"
    },
    {
      "objective": "래그맨과 대화 후 인터체인지에서 생존 후 탈출하거나 3회 방문 후 레그맨과 대화하기",
      "guide": "래그맨과 대화 후 인터체인지에서 생존 후 탈출하거나 3회 방문 후 레그맨과 대화 시 세관 맵과 스키어 해금",
      "count": 3
    },
    {
      "objective": "스키어와 대화 후 세관에서 살아서 탈출하기",
      "guide": "스키어와 대화 후 세관에서 살아서 탈출하기"
    },
    {
      "objective": "스키어에게 건축 자재 카테고리 아이템 인레이드 건네기",
      "guide": "스키어에게 건축 자재 카테고리 아이템 인레이드 건네기 (메카닉 해금, 공장 맵 해금)",
      "count": 5
    },
    {
      "objective": "메카닉과 대화 후 공장에서 살아서 탈출하기",
      "guide": "메카닉과 대화 후 공장에서 살아서 탈출하기"
    },
    {
      "objective": "메카닉에게 무기 2개 건네기",
      "guide": "메카닉에게 무기 2개 건네기 (프라퍼 해금, 삼림 해금)",
      "count": 2
    },
    {
      "objective": "삼림에서 적 사살하기",
      "guide": "삼림에서 적 사살하기",
      "count": 3
    },
    {
      "objective": "삼림에서 살아서 탈출하기",
      "guide": "삼림에서 살아서 탈출하기(피스키퍼 해금, 해안선 맵 해금)",
      "count": 1
    },
    {
      "objective": "터미널 항구 입구를 찾으세요.",
      "guide": "터미널 항구 입구를 찾으세요. (해안선 메인 도로 동쪽 끝 초소 밑 인터폰을 사용하기)",
      "count": 1,
      "images": [
        "/images/story-chapters/tour/step-10-image-01.webp"
      ]
    },
    {
      "objective": "해안선에서 살아서 탈출하기",
      "guide": "해안선에서 살아서 탈출하기",
      "count": 1
    },
    {
      "objective": "타로코프에서 탈출할 방법을 찾으세요",
      "guide": "타로코프에서 탈출할 방법을 찾으세요(메카닉에게 8,000달러 건네기, 등대 맵 해금)",
      "count": 1
    },
    {
      "objective": "프라퍼에게 PMC 독택  건네기",
      "guide": "프라퍼에게 PMC 독택  건네기(리저브 맵 해금)",
      "count": 1
    },
    {
      "objective": "테라그룹 비밀 시설에 접근하세요 및 각종 장소 방문하기",
      "guide": "트랜짓을 이용하여 랩에 방문하기(공장(지하 하수구)이나 타르코프 시내(박물관 주변)에서 이동가능)\n메니저의 사무실 방문하기 (돔구역 중앙 2층 TerraGroup Labs manager's office room key사용처 앞 회의실)\n서버실 방문하기(서버실)\n배출 시스템 방문하기(지하 Sewage Conduit 탈출구)",
      "count": 3
    }
  ],
  "Falling Skies": [
    {
      "objective": "추락한 비행기 발견하고 프라퍼와 대화하기",
      "guide": "추락한 비행기 발견하고 프라퍼와 대화하기\n프라퍼 우호도 2필요"
    },
    {
      "objective": "프라퍼에게 USB 건네기",
      "guide": "프라퍼에게 USB 건네기\nTunnel 탈출구 앞 SUV 발 받침에 있음",
      "count": 1
    },
    {
      "objective": "비행기의 [비행 기록 장치]를 탐색하세요.",
      "guide": "비행기의 [비행 기록 장치]를 탐색하세요.\n추락한 비행기의 파손된 부분에 있습니다",
      "count": 1
    },
    {
      "objective": "[비행 기록 장치]를 지정된 장소에 두세요.",
      "guide": "[비행 기록 장치]를 지정된 장소에 두세요.\n해안선 스캐브 섬 건물 내부 부서진 코너에 비행 기록 장치 설치하기",
      "count": 1
    },
    {
      "objective": "[비행기 승무원의 교신 기록]을 프라퍼에게 넘겨주세요",
      "guide": "해안선 늪지대 이장의 집 침대 밑",
      "count": 1
    },
    {
      "objective": "[Elektronik의 보안 플래시 드라이브]를 프라퍼에게 넘겨주세요.",
      "guide": "해안선 늪지대 이장의 집 책상 위 깨진 접시 사이",
      "count": 1
    },
    {
      "objective": "[Armored case]를 회수하세요.",
      "guide": "삼림 추락한 비행기 조정석 추가 문서 1개 있음",
      "count": 1
    },
    {
      "objective": "[Armored case]를 프라퍼에게 넘네거나 [Armored case]를 가지기",
      "guide": "이후 진행에 영향을 주는 중요한 분기입니다",
      "count": 1
    }
  ],
  "Batya": [
    {
      "objective": "BEAR의 흔적을 찾으세요. (BEAR 흔적을 방문 혹은 BEAR 부대 마크 수집)",
      "guide": "방문은 세관(신골조), 리저브, 해안선\n부대 마크 수집은 세관(안테나), 삼림(호송대)",
      "count": 1
    },
    {
      "objective": "[Gnezdo 전초기지]를 찾으세요(인터체인지)",
      "guide": "울트라몰 외부 동쪽 텐트 구역 총 6개의 스토리 아이템이 있음",
      "count": 6,
      "images": [
        "/images/story-chapters/batya/step-02-image-01.webp",
        "/images/story-chapters/batya/step-02-image-02.webp",
        "/images/story-chapters/batya/step-02-image-03.webp",
        "/images/story-chapters/batya/step-02-image-04.webp",
        "/images/story-chapters/batya/step-02-image-05.webp",
        "/images/story-chapters/batya/step-02-image-06.webp"
      ]
    },
    {
      "objective": " [Ryabina 전초기지]를 찾으세요 (삼림)",
      "guide": "삼림 제재소 북쪽 3거리 서쪽 바위 산 스토리 아이템 2개",
      "count": 2,
      "images": [
        "/images/story-chapters/batya/step-03-image-01.webp",
        "/images/story-chapters/batya/step-03-image-02.webp"
      ]
    },
    {
      "objective": "[Carousel 전초기지]를 찾으세요 (인터체인지)",
      "guide": "이데아 정문 2층 좌측 구역 스토리 아이템 7개",
      "count": 7,
      "images": [
        "/images/story-chapters/batya/step-04-image-01.webp",
        "/images/story-chapters/batya/step-04-image-02.webp",
        "/images/story-chapters/batya/step-04-image-03.webp",
        "/images/story-chapters/batya/step-04-image-04.webp",
        "/images/story-chapters/batya/step-04-image-05.webp",
        "/images/story-chapters/batya/step-04-image-06.webp",
        "/images/story-chapters/batya/step-04-image-07.webp"
      ]
    },
    {
      "objective": "Find Voevoda's personal belongings",
      "guide": "삼림에서  스토리 아이템 3개 얻어오기 (ZB-016 북동쪽 무덤)\n",
      "count": 3,
      "images": [
        "/images/story-chapters/batya/step-05-image-01.webp",
        "/images/story-chapters/batya/step-05-image-02.webp",
        "/images/story-chapters/batya/step-05-image-03.webp"
      ]
    },
    {
      "objective": "Learn more about the Bogatyr squad's activities",
      "guide": "제작대에서 휴대폰을 이용해 테이프 2종 만들기",
      "count": 1
    },
    {
      "objective": "정보 시설 Lv.3 달성 후 보에보다와 대화하기",
      "guide": "정보 시설 Lv.3 달성 후 보에보다와 대화하기",
      "count": 1
    },
    {
      "objective": "등대지기와 대화하기",
      "guide": "등대지기와 대화하기",
      "count": 1
    },
    {
      "objective": "등대지기에게 [Bogatyr 분대의 모든 소지품]을 건네기",
      "guide": "Voevoda's Audio Recorder\nTaran's Postcard\nStrelets' Amulet\nMoreman's Dog Tag\nBogatyr Squad Patch",
      "count": 5,
      "images": [
        "/images/story-chapters/batya/step-09-image-01.webp"
      ]
    },
    {
      "objective": "보에보다가 연락할 때까지 기다리세요",
      "guide": "",
      "count": 1
    },
    {
      "objective": "죽지 않고 15명의 적 사살하기 (Eliminate 15 targets without dying)",
      "guide": "",
      "count": 15
    },
    {
      "objective": "죽지 않고 4명의 PMC를 사살하기 (Kill 4 PMCs without dying)",
      "guide": "",
      "count": 4
    },
    {
      "objective": "돌격소총 스킬 10 레벨을 달성하기 (Level up Assault Rifles skill to 10)",
      "guide": "",
      "count": 1
    },
    {
      "objective": "경기관총 스킬 5 레벨을 달성하기 (Level up Light Machine Guns to 5)",
      "guide": "",
      "count": 1
    },
    {
      "objective": "스트레스 저항력 스킬 10 레벨을 달성하기 (Level up Stress Resistance to 10)",
      "guide": "",
      "count": 1
    },
    {
      "objective": "근력 스킬 15 레벨을 달성하기 (Level up Strength to 15)",
      "guide": "",
      "count": 1
    },
    {
      "objective": "[보에보다]와 연락하고 배신자의 흔적 찾기",
      "guide": "등대 남부 프라퍼 캠프 (등대지기 섬 입구 건너편 산 위) 문서 줍기",
      "count": 1
    },
    {
      "objective": "프라퍼를 심문하기",
      "guide": "프라퍼와 대화하기",
      "count": 1
    },
    {
      "objective": "광신도들이 [장군]과 어떻게 연결되어 있는지 알아보기",
      "guide": "세관 314호에서 쪽지 줍기\n* 해안선 어부의 집과 삼림의 컬티서클에서도 얻을 수 있습니다.\n* 해안선 스캐브 섬 삼림 검문소 컬티서클\n(모두 얻을 필요 없습니다. 선택)",
      "count": 1,
      "images": [
        "/images/story-chapters/batya/step-19-image-01.webp"
      ]
    },
    {
      "objective": "등대지기와 대화하기",
      "guide": "",
      "count": 1
    },
    {
      "objective": "등대지기가 [Unheard에서 문서]를 준비할 때까지 기다리기",
      "guide": "메카닉을 통해 연락오면 등대지기 문 앞  붉은 상자 위 문서 얻기",
      "count": 1
    }
  ],
  "Accidental Witness": [
    {
      "objective": "코즐로프(Kozlov)가 살았던 곳을 알아보세요",
      "guide": "세관 2층짜리 기숙사 110호 문 오른쪽의 노트",
      "count": 1
    },
    {
      "objective": "코즐로프(Kozlov)가 무슨 일에 연루되었는지 알아보기",
      "guide": "세관 2층짜리 기숙사 110호 내부 편쪽지",
      "count": 1
    },
    {
      "objective": "상인들에게 아나스타샤에 대해 물어보세요",
      "guide": "스키어와 대화하기",
      "count": 1
    },
    {
      "objective": "스키어 공범의 아파트에 접근하세요",
      "guide": "Zmeisky Building 3 Apartment Key 필요",
      "count": 1,
      "images": [
        "/images/story-chapters/accidental-witness/step-04-image-01.webp"
      ]
    },
    {
      "objective": "스키어 공범의 아파트에 대해 자세히 알아보고 아파트에 있는 문서들을 읽어보기",
      "guide": "",
      "count": 1,
      "images": [
        "/images/story-chapters/accidental-witness/step-05-image-01.webp",
        "/images/story-chapters/accidental-witness/step-05-image-02.webp"
      ]
    },
    {
      "objective": "스키어와 대화한 후 레그맨과 대화하기",
      "guide": "",
      "count": 1
    },
    {
      "objective": "아나스타샤의 아파트를 찾으세요",
      "guide": "7번이라 적힌 문",
      "count": 1,
      "images": [
        "/images/story-chapters/accidental-witness/step-07-image-01.webp"
      ]
    },
    {
      "objective": "아나스타샤의 건물 입구를 조사하기 & 아나스타샤에 대해 자세히 알아보기",
      "guide": "현관 우편함의 문서 2개 획득 후 읽기",
      "count": 1
    },
    {
      "objective": "배달부 파샤를 찾은 후 매복 지점을 수색하기",
      "guide": "이미지의 위치에 있는 자전거 쓰러진 바위의 코트 밑 문서",
      "count": 1,
      "images": [
        "/images/story-chapters/accidental-witness/step-09-image-01.webp"
      ]
    },
    {
      "objective": "르샬라의 은닉처를 찾기 & 르샬라의 벙커하우스를 조사하기",
      "guide": "Reshala's bunkhouse key 필요\n내부의 스토리 아이템 2개",
      "count": 1,
      "images": [
        "/images/story-chapters/accidental-witness/step-10-image-01.webp"
      ]
    },
    {
      "objective": "코즐로프(Kozlov)의 은신처를 찾기 & 코즐로프(Kozlov)의 증거를 확보하기",
      "guide": "마당 삽 뒤에 테이프",
      "count": 1,
      "images": [
        "/images/story-chapters/accidental-witness/step-11-image-01.webp"
      ]
    }
  ],
  "Blue Fire": [
    {
      "objective": "메카닉(Mechanic)과 EMP 블라스트에 대해서 대화하기",
      "guide": "삼림 전초기지에서 문서 주워온 후 진행가능",
      "count": 1,
      "images": [
        "/images/story-chapters/blue-fire/step-01-image-01.webp"
      ]
    },
    {
      "objective": "[장치 조각]을 찾기 (Locate and obtain the device fragment)",
      "guide": "타르코프 시내 Car dealership closed section key를 사용하는 렉소스 내부 또는 Mysterious room marked key를 사용하는 마크방 내부에서 획득가능",
      "count": 1
    },
    {
      "objective": "[장치 조각]을 메카닉에게 건네주기",
      "guide": "",
      "count": 1
    },
    {
      "objective": "랩, 연구소(The Lab)의 서버실에 [해킹 장비]를 설치하기",
      "guide": "서버실 1층 ",
      "count": 1,
      "images": [
        "/images/story-chapters/blue-fire/step-04-image-01.webp"
      ]
    },
    {
      "objective": "(선택지 1) [Item 1156 조각]을 메카닉에게 건네주세요. (Hand over the fragment of Item 1156 to Mechanic) or (선택지 2) [Item 1156 조각]을 내가 갖습니다. (Keep the fragment of Item 1156 for yourself) ",
      "guide": "메카닉과 대화하면 [Item 1156 조각]을 달라고 합니다. 주면 150만 루블을 얻을 수 있습니다.",
      "count": 1
    },
    {
      "objective": "[Item 1156]에 대한 단서를 찾아보기 (Find a lead on Item 1156)",
      "guide": "그라운드 제로 테라그룹의 4번 방을 들어가야 함으로 연구원 시체에서 키를 챙겨야 함\n",
      "count": 1,
      "images": [
        "/images/story-chapters/blue-fire/step-06-image-01.webp"
      ]
    },
    {
      "objective": "[Rus 우체국]을 조사하기",
      "guide": "Audio recorder, Rus Post car key 챙기기\n타르코프 시내의 우체국에서 3개의 테이프 획득 후 듣기",
      "count": 1,
      "images": [
        "/images/story-chapters/blue-fire/step-07-image-01.webp",
        "/images/story-chapters/blue-fire/step-07-image-02.webp",
        "/images/story-chapters/blue-fire/step-07-image-03.webp",
        "/images/story-chapters/blue-fire/step-07-image-04.webp"
      ]
    },
    {
      "objective": "[Item 1156의 청사진(설계도)]을 얻기",
      "guide": "Rus Post car key를 사용하여 차량 트렁크에서 문서 획득",
      "count": 1,
      "images": [
        "/images/story-chapters/blue-fire/step-08-image-01.webp"
      ]
    }
  ],
  "Boreas": [
    {
      "objective": "[테라그룹]과 [패러다임] 사이의 관계에 대해서 알아보세요. / 메카닉에게 조난 신호가 어디서 발생한 것인지 물어보세요.",
      "guide": "Paradigm Shipping poster 패러다임 쉬핑 포스터 얻기 또는 정보 시설 Lv.3로 라디오 신호 수신받기\n메카닉과 대화하기",
      "count": 1,
      "images": [
        "/images/story-chapters/boreas/step-01-image-01.webp"
      ]
    },
    {
      "objective": "삼림, 우드(Woods)에 있는 통신탑 아래에 있는 장비를 찾기",
      "guide": "공구세트 (Toolset) 필요\n스캐브 벙커의 안테나 밑 기계 수리하기",
      "count": 1,
      "images": [
        "/images/story-chapters/boreas/step-02-image-01.webp",
        "/images/story-chapters/boreas/step-02-image-02.webp"
      ]
    },
    {
      "objective": "Paradigm Shipping 관련 서류를 찾아 확보하기",
      "guide": "등대 북쪽 기차역 창고 책상에서 문서 획득하기\n",
      "count": 1,
      "images": [
        "/images/story-chapters/boreas/step-03-image-01.webp"
      ]
    },
    {
      "objective": "메카닉에게 \"Boreas\"에 관해 말하기",
      "guide": "메카닉과 대화하기",
      "count": 1
    },
    {
      "objective": "쇄빙선까지 이동할 교통편을 준비하기",
      "guide": "* 만약 Falling skies에서 아머드 케이스(Armored case)를 프라퍼에게 주지 않았다면 Military power filter 군용 전력 필터 3개를 먼저 건네기\n* 만약 Falling skies를 아직 완료하지 않았다면 리저브(Reserve)에서 아무 적 30명을 사살한 뒤 Wood Transit에서 옐로우 플레어(RSP-30 reactive signal cartridge (Yellow)) 발사하기\n\nAMG-10 hydraulic fluid 스폰위치 \n블랙 비숍 지하창고에 2곳\n블랙 폰 지하 선반 1곳\n헬기 내부 2곳\n헬기 꼬리  지게차 바퀴 1곳 중 랜덤 1곳",
      "count": 1,
      "images": [
        "/images/story-chapters/boreas/step-05-image-01.webp",
        "/images/story-chapters/boreas/step-05-image-02.webp",
        "/images/story-chapters/boreas/step-05-image-03.webp",
        "/images/story-chapters/boreas/step-05-image-04.webp",
        "/images/story-chapters/boreas/step-05-image-05.webp",
        "/images/story-chapters/boreas/step-05-image-06.webp",
        "/images/story-chapters/boreas/step-05-image-07.webp"
      ]
    },
    {
      "objective": "쇄빙선까지 이동할 다른 방법을 찾기",
      "guide": "BTR 운전수와 대화하기\n* [BTR 퀘스트] The Price of Independence를 완료한 경우\n  7.62x54mm R BT gzh 200발을 BTR 운전수에게 건네기\n* [BTR 퀘스트] Choose Your Friends Wisely를 완료한 경우\n  세관 신골조와 인텔방 사이에서 스키어의 보고서 획득 후 신골조 불타는 드럼통에서 태우기\n후 해안선 또는 인터체인지의 밀수업자 지역에서 적 15명 사살하기\n* BTR 퀘스트 라인을 완료하지 않은 경우\n 해안선 또는 인터체인지의 밀수업자 지역에서 적 10명 사살하기",
      "count": 1,
      "images": [
        "/images/story-chapters/boreas/step-06-image-01.webp",
        "/images/story-chapters/boreas/step-06-image-02.webp",
        "/images/story-chapters/boreas/step-06-image-03.webp"
      ]
    },
    {
      "objective": "BTR 운전수에게 돌아와 보고하기",
      "guide": "BTR 운저수와 대화하기\n메카닉과 대화하기\n이후 Sudak-Tudak marine repair kit 획득 후 쇄빙선 이동 가능",
      "count": 1
    },
    {
      "objective": "쇄빙선에 도착하기",
      "guide": "쇄빈선에 진입 후 생존한 승무원과 인터폰으로 대화하기(스폰기준 왼쪽 입구의 오르쪽 방)",
      "count": 1
    },
    {
      "objective": "엔진룸에 도달하기",
      "guide": "엔진룸 키카드(Boreas engine room keycard) 필요 (1층 수술대 방 시체 주변에 있음)\n지항 1층으로 내려가는 계단 앞 통로 오른쪽 방향의 2번재 문",
      "count": 1
    },
    {
      "objective": "쇄빙선 상부 구조물에 도달할 방법을 찾기",
      "guide": "엔진룸 교전 승리후 3층 정면 문을 진입후 계단으로 외부 대형 철문을 두고 교전 후 헬기패드 밑 통로 교전 후 사슬로 잠긴 문에 방문 후 그린 플레어와 2,400유로를 이용하여 탈출(쇄빙선 직행 퀘스트 시작가능(Stick to It))",
      "count": 1
    },
    {
      "objective": "메카닉에게 폭발물에 대해 물어보기",
      "guide": "메카닉과 대화하기\n프라퍼와 대화하기\nSZ-1 폭약를 프라퍼에게 구매 후 사슬로 잠긴 문을 열수있음",
      "count": 1
    },
    {
      "objective": "생존 과학자에게 Level 6 잠긴 문을 여는 코드를 물어보기",
      "guide": "입구에 있던 인터폰을 통해  코드 얻기\n메카닉에게 두번재 코드 얻기\n보스 구역 위쪽에 선원실이 있고 외부로 나와서 위쪽으로 이동하면 넘버패드로 막힌 문이 있습니다. (Level 6 구역)(비밀번호 312220)\n메카닉과 대화하기",
      "count": 1
    },
    {
      "objective": "랩의 서버실에 해킹 장비를 설치하기",
      "guide": "랩 서버실 1층 서버컴에 해킹 장비 설치하기\n메카닉과 대화하기",
      "count": 1,
      "images": [
        "/images/story-chapters/boreas/step-13-image-01.webp"
      ]
    },
    {
      "objective": "엔진실 지붕에 있는 손상된 문에 도달하기",
      "guide": "보스구역 내부 주방에서 BBQ 토치 획득하기\n토치를 이용해 해치 열기",
      "count": 1
    },
    {
      "objective": "쇄빙선 선장을 구조하기",
      "guide": "선장 이미 사망함\n손에 있는 C-1키카드 획득하기",
      "count": 1
    },
    {
      "objective": "과학자에게 선장의 죽음을 알리기",
      "guide": "입구쪽 생존자에게 인터폰으로 대화하기",
      "count": 1
    },
    {
      "objective": "BTR 운전수에게 쇄빙선에서 과학자를 대피시키는 것을 도와줄 수 있는지 물어보기",
      "guide": "BTR 운저수에게 방독면 5개 건네기\nBTR 운저수에게 5클래스 이상 방탄복 2개 건네기\nBTR 운저수에게 Kirasa-N 방탄복 1개 건네기\n쇄빙선의 적 20명 사살하기",
      "count": 1
    },
    {
      "objective": "과학자에게 탈출 준비가 완료되었음을 알기",
      "guide": "쇄빙선 입구 생존자와 대화하기\n",
      "count": 1
    },
    {
      "objective": "BTR 운전수에게 과학자 구조가 어떻게 되었는지 물어보기",
      "guide": "BTR 운전수와 대화하기\nC-3 키카드를 건네받기(생존자가 갇혀있던 방 녹음된 테이프 하나와 레덱스 4개가 고정 스폰)",
      "count": 1
    },
    {
      "objective": "C-1 구역을 찾기",
      "guide": "C-1 키카드 서버룸은 넘버패드방 선원실 최상층에 있는 함교로 나가는 문 바로 앞\nVPX와 닮은 C-1 아카이브 디스크 획득하기",
      "count": 1
    },
    {
      "objective": "메카닉에게 해독을 부탁하기",
      "guide": "울트라링크 위성 모듈 3개 인레이드 건네기\nRAM 모듈 4개 인레이드 건네기\nIBX 기가채드 암호 연산 장치 2개 인레이드 건네기\n쇄빙선 아카이브 데이터(Icebreaker archive data)를 우편으로 보내줌",
      "count": 1
    }
  ],
  "The Labyrinth": [
    {
      "objective": "상인들에게 지하 시설에 대해 물어보기",
      "guide": "해안선 지하 미궁 입구까지 들어가는 퀘스트 Hidden Layer 클리어 이후 진행가능\n예거와 대화한 후 48시간 후에 미궁 입장 키카드 2개를 줌",
      "count": 1
    },
    {
      "objective": "미궁에서 BEAR 베어 분대의 위치 찾기",
      "guide": " Audio recorder 가지고 출발\n분대원에 대한 정보 위치는 첫 이미지와 같고 \n미궁 중아앙 트렉터 옆 과학자 시체 머리 밑\n미사일 시설 안 과학자 시체 손 밑\n동남족 방 가스통 및 시체 밑\nARIADNE'S PATH 탈출구 근처\n북동쪽 방 시체 밑\n2번 방 앞",
      "count": 1,
      "images": [
        "/images/story-chapters/the-labyrinth/step-02-image-01.webp"
      ]
    },
    {
      "objective": "잠긴 사무실에 접근하기",
      "guide": "Observation room key를 과학자 시체에서 얻은 후 지도의 위치의 사무실 내부의  스토리 아이템 2개 획득\n",
      "count": 1,
      "images": [
        "/images/story-chapters/the-labyrinth/step-03-image-01.webp"
      ]
    },
    {
      "objective": "예거에게 오디오 테이프를 건네기",
      "guide": "테이프를 듣은 후 예거에게 테이프 건네기",
      "count": 1
    },
    {
      "objective": "미궁 시설 조사 보고서를 읽기",
      "guide": "해안선 부둣가 입구 옆 하수구 옆",
      "count": 1,
      "images": [
        "/images/story-chapters/the-labyrinth/step-05-image-01.webp",
        "/images/story-chapters/the-labyrinth/step-05-image-02.webp"
      ]
    }
  ],
  "The Unheard": [
    {
      "objective": "타르코프 시내(Streets of Tarkov)의 테라그룹 관련 건물에서 [PURIFICATION 서류]를 획득하기",
      "guide": "타르코프 시내 북쪽의 건물 내부에서 서류를 획득해야하며 ",
      "count": 1,
      "images": [
        "/images/story-chapters/the-unheard/step-01-image-01.webp",
        "/images/story-chapters/the-unheard/step-01-image-02.webp",
        "/images/story-chapters/the-unheard/step-01-image-03.webp",
        "/images/story-chapters/the-unheard/step-01-image-04.webp",
        "/images/story-chapters/the-unheard/step-01-image-05.webp"
      ]
    },
    {
      "objective": "[특수 촉매 배송]에 관한 더 자세한 정보를 찾기",
      "guide": "연구소 2층 남쪽 사무실\n연구소 1층 돔옆 연구실\n공장 1층 깨진 바닥 옆 드럼통 ",
      "count": 1,
      "images": [
        "/images/story-chapters/the-unheard/step-02-image-01.webp",
        "/images/story-chapters/the-unheard/step-02-image-02.webp",
        "/images/story-chapters/the-unheard/step-02-image-03.webp"
      ]
    },
    {
      "objective": "[르제프스키(Rzhevsky)의 업무용 차량]을 찾기",
      "guide": "타르코프 시내 렉소스 옆 중앙 도로의 차량 ",
      "count": 1,
      "images": [
        "/images/story-chapters/the-unheard/step-03-image-01.webp"
      ]
    },
    {
      "objective": "[르제프스키 차량의 하드 드라이브]에서 데이터를 복구하기",
      "guide": "정보 시설 Lv.2에서 제작 가능 이후 읽어야 함",
      "count": 1
    },
    {
      "objective": " [블루 아이스 연료 촉매 연구]에 관한 문서를 찾아보기",
      "guide": "TerraGroup storage room keycard 필요\n공장 지하 키카드방  내부 스토리 아이템 2개 획득",
      "count": 1,
      "images": [
        "/images/story-chapters/the-unheard/step-05-image-01.webp"
      ]
    },
    {
      "objective": "연구소에서 [A.P에 관한 언급]을 탐색하기",
      "guide": "연구소 블블방 옆 회의실 화이트보드에 쪽지\n연구소 주방 밑 1층 강의실 내부 녹음 테이프 2개 ",
      "count": 1
    },
    {
      "objective": "(해안선(Shoreline))헬스 리조트에서 [A.P의 방]을 찾기",
      "guide": "해안선 헬스리조트 E305호 스토리 아이템 3개 획득하기",
      "count": 1,
      "images": [
        "/images/story-chapters/the-unheard/step-07-image-01.webp"
      ]
    },
    {
      "objective": " A.P의 방에서 얻은 [플래시 드라이브를 해독] 하기",
      "guide": "정보 시설 Lv.2에서 제작 가능 해독 후 메카닉과 대화 & 500만 루블 건네기",
      "count": 1
    },
    {
      "objective": "일렉트로닉의 소식을 기다리기",
      "guide": "Mr. Kerman이 연락함",
      "count": 1
    },
    {
      "objective": "[A.P의 USB 드라이브에 있는 기술 파일]을 [TerraGroup 키카드]에 통합하기",
      "guide": "정보 시설에서 그린 키 카드 재프로그래밍하기",
      "count": 1
    },
    {
      "objective": "[A.P의 아파트]에 있는 [비밀방]에 접근",
      "guide": "제작한 키카드(Reprogrammed keycard for A.P.'s apartment lock) & 테라그룹 아파트 열쇠(TerraGroup corporate apartment key) 필요\n타르코프 시내 지도 위치의 건물 2층 이후 이미지를 따라 진행하면  첫 문에서 아파트 열쇠 사용 후 마지막 문 이후 키카드 사용 후 방에서 스토리 아이템 4개 획득하기",
      "count": 1,
      "images": [
        "/images/story-chapters/the-unheard/step-11-image-01.webp",
        "/images/story-chapters/the-unheard/step-11-image-02.webp",
        "/images/story-chapters/the-unheard/step-11-image-03.webp",
        "/images/story-chapters/the-unheard/step-11-image-04.webp",
        "/images/story-chapters/the-unheard/step-11-image-05.webp"
      ]
    }
  ],
  "They Are Already Here": [
    {
      "objective": "[세계의 눈에 관한 노트]를 찾기",
      "guide": "해안선 스캐브섬 부서진 집의 박스 밑 문서 획득하기",
      "count": 1,
      "images": [
        "/images/story-chapters/they-are-already-here/step-01-image-01.webp"
      ]
    },
    {
      "objective": "[세계의 눈과 연결된 장소]를 (단서를) 찾기",
      "guide": "등대 버려진 마을 고문방에서 단서 획득하기\nCult victim's apartment key 획득 가능 스폰장소 4곳",
      "count": 1,
      "images": [
        "/images/story-chapters/they-are-already-here/step-02-image-01.webp",
        "/images/story-chapters/they-are-already-here/step-02-image-02.webp",
        "/images/story-chapters/they-are-already-here/step-02-image-03.webp",
        "/images/story-chapters/they-are-already-here/step-02-image-04.webp",
        "/images/story-chapters/they-are-already-here/step-02-image-05.webp",
        "/images/story-chapters/they-are-already-here/step-02-image-06.webp"
      ]
    },
    {
      "objective": "[컬티 피해자의 아파트]를 찾기",
      "guide": "Cult victim's apartment key 필요\n타르코프 시내에서 피해자 아파트 방문\n방 내부에서 스토리 아이템 3개 획득하기",
      "count": 1,
      "images": [
        "/images/story-chapters/they-are-already-here/step-03-image-01.webp",
        "/images/story-chapters/they-are-already-here/step-03-image-02.webp",
        "/images/story-chapters/they-are-already-here/step-03-image-03.webp",
        "/images/story-chapters/they-are-already-here/step-03-image-04.webp"
      ]
    },
    {
      "objective": "컬티스트 사제 사살하기",
      "guide": "해안선, 삼림,  해안선, 공장, 그라운드 제로 야간 22:00 ~ 07:00 사이에 조우 가능 \n개인적인 추천은 공장(야간)으로 빠르게 돌리기",
      "count": 1
    },
    {
      "objective": "세계의 눈에 관해 [더 많은 정보]를 얻기",
      "guide": "아무 마크방에서 획득 가능",
      "count": 1
    },
    {
      "objective": "등대(Lighthouse)에서 [세계의 눈]이 표시된 지역을 찾기",
      "guide": "등대 하부 로그 캠프 메인 건물 2층 서쪽 방향에 있음\n등대 하부 로그 캠프 차고 앞 4륜 오토바이 위",
      "count": 1,
      "images": [
        "/images/story-chapters/they-are-already-here/step-06-image-01.webp",
        "/images/story-chapters/they-are-already-here/step-06-image-02.webp"
      ]
    },
    {
      "objective": "삼림에서 [세계의 눈]이 표시된 지역을 찾기",
      "guide": "북쪽 늪지대 마을 광신도 서클 집 내부 화이트 보드",
      "count": 1
    },
    {
      "objective": "해안선(Shoreline)에서 [세계의 눈]이 표시된 지역을 찾기",
      "guide": "공구세트(Toolset) 필요\n이미지 위치의 시체에서 문서 획득 및 건물 수리",
      "count": 1,
      "images": [
        "/images/story-chapters/they-are-already-here/step-08-image-01.webp",
        "/images/story-chapters/they-are-already-here/step-08-image-02.webp",
        "/images/story-chapters/they-are-already-here/step-08-image-03.webp"
      ]
    },
    {
      "objective": "메카닉에게 [14-4 KORD 스테이션]에 대해 알아보기",
      "guide": "메카닉과 대화 후 정보 시설 Lv.1에서 키카드 복구하기",
      "count": 1
    },
    {
      "objective": "[ARRS 14-4 KORD 스테이션]을 철저히 조사하기 (Investigate ARRS Station 14-4 KORD thoroughly.)",
      "guide": "오디오 레코더, 14-4 PASS키, USB 필요\n인터체인지 발전소 지하에서 잠금방 들어갈 때 키카드 사용\n들어가서 문 하로 뒤 전원버튼에 키카드 사용 \n철문 내부의 전원을 올리고 USB를 서버 컴에 설치\n금고에서 테이프 획득한 후 탈출",
      "count": 1,
      "images": [
        "/images/story-chapters/they-are-already-here/step-10-image-01.webp",
        "/images/story-chapters/they-are-already-here/step-10-image-02.webp",
        "/images/story-chapters/they-are-already-here/step-10-image-03.webp",
        "/images/story-chapters/they-are-already-here/step-10-image-04.webp"
      ]
    },
    {
      "objective": "ARRS 스테이션에서 [USB 플래시 드라이브를 회수] 하기",
      "guide": "똑같이 발전소 지하로 입장 벽면 모니터 앞 책상의 문서 줍기\n철문 내부 책상 밑 버튼 누르기 (누르지 않고 탈출 시 실패)\nUSB 회수 후 탈출",
      "count": 1,
      "images": [
        "/images/story-chapters/they-are-already-here/step-11-image-01.webp",
        "/images/story-chapters/they-are-already-here/step-11-image-02.webp",
        "/images/story-chapters/they-are-already-here/step-11-image-03.webp"
      ]
    },
    {
      "objective": "데이터가 저장된 [USB 플래시 드라이브를 메카닉에게 전달]하기",
      "guide": "메카닉과 대화 후 USB 건넨 후 \n메카닉 메시지로 ARRS 시스템에 관한 문서 획득 후 읽기",
      "count": 1
    }
  ]
};
