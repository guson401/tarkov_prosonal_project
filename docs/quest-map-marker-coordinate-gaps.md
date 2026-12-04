# 퀘스트 지도 마커 좌표 보완 목록

확인일: 2026-12-04  
출처: [Tarkov.dev 일반 퀘스트 API](https://json.tarkov.dev/regular/tasks), [`tasks_en` 목표 문구](https://json.tarkov.dev/regular/tasks_en)

## 좌표 보완이 필요한 목표

아래 목표는 특정 지점에 설치하거나 찾아가야 하지만, API의 `objectives[].zones[]`에 지도 좌표(`position.x`, `position.z`)가 없습니다. 좌표를 확인해 퀘스트 목표 마커로 추가해야 합니다.

### Scope the Clearing

- Lighthouse: 밀수 열차 승강장에 첫 번째 Wi-Fi 카메라 설치
- Lighthouse: 밀수 열차 승강장에 두 번째 Wi-Fi 카메라 설치
- Lighthouse: Lighthouse의 Woods 전환 지점에 세 번째 Wi-Fi 카메라 설치

### Ease the Move

- Lighthouse: 버려진 섬 마을의 첫 번째 Rogue 은닉처를 찾아 MS2000 마커 설치
- Lighthouse: 버려진 섬 마을의 두 번째 Rogue 은닉처를 찾아 MS2000 마커 설치
- Lighthouse: 동굴의 Rogue 은닉처를 찾아 MS2000 마커 설치

### Wiring the Vessel

- Icebreaker: 엔진실로 이어지는 자동화실의 장비 수리
- Icebreaker: 엔진실 아래 자동화실의 장비 수리
- Icebreaker: 저장실 근처 자동화실의 장비 수리
- Icebreaker: 중앙 제어실에 해킹 장치 설치

### Beneath The Streets

- Streets of Tarkov: The Lab으로 이어지는 통로 찾기

## 판정 기준과 참고

- `mark`, `plantItem` 목표와 특정 통로를 찾는 목표를 위치 마커가 필요한 대상으로 분류했습니다. 총 **4개 퀘스트, 11개 목표**입니다.
- Arena 경기 승리처럼 지도상의 특정 지점을 요구하지 않는 `visit` 목표와, 맵 전체 방문 목표는 목록에서 제외했습니다.
- *Beneath The Streets*의 전환 이용 목표는 별도 목적지 좌표가 없지만, 맵 API의 전환 지점 마커와 연결할 수 있어 위 목록에 넣지 않았습니다.
- 좌표 확인 시 맵 화면 우상단에 표시되는 `X`, `Z` 값을 기록하면 됩니다. 현재 표시는 위치 좌표만 제공하며 높이 `Y`는 포함하지 않습니다.
