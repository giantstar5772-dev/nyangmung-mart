# 🌐 냥멍 편의점 제국 v3.0 — 온라인 어댑터 연결 안내 (기본 꺼짐)

이 게임은 **오프라인 미니앱/PWA**입니다. 랭킹은 ① 내 기록 보드 · ② 도전 코드 `NM3` · ③ 시즌 NPC 목표로만 동작하고, **온라인 서버로 아무것도 전송하지 않습니다.**
온라인 랭킹·반려동물 자랑(선택)을 나중에 **무료 Supabase** 같은 곳에 붙일 수 있도록 연결 자리(어댑터)만 준비해 두었습니다.

## 준비된 자리

`index.html` 안의 `window.NYANG_ONLINE_ADAPTER`:

```js
window.NYANG_ONLINE_ADAPTER = {
  version: 1,
  enabled: false,   // ← 기본값. false면 아무 요청도 보내지 않음
  baseUrl: '',      // ← Supabase Edge Function 등 엔드포인트 주소
  fetchBoard(),     // GET {baseUrl}/board  → [{nick, level, lifetime, petEmoji, ...}]
  submitPet(payload) // POST {baseUrl}/pets → {nick, level, lifetime, petName, petKind}
};
```

- 랭킹 탭의 "🌐 온라인 랭킹 · 반려동물 자랑 (준비 중)" 카드는 `enabled`가 false인 동안 **"상태: 오프라인 · 온라인 어댑터 꺼짐"**으로 정직하게 표시됩니다.
- `enabled: true`로 바꾸기 전에는 어떤 네트워크 요청도 일어나지 않습니다.
- **반려동물 사진은 절대 올리지 않습니다.** 어댑터 `submitPet`은 닉네임·레벨·누적 매출 같은 숫자와 펫 이름/종류(고양이·강아지)만 보내도록 설계했고, 사진(data URL)은 이 기기 localStorage(`nyangmung.pet.v1`)에만 남습니다.

## 무료로 실제 온라인 랭킹 켜는 예시 (Supabase)

1. supabase.com에서 무료 프로젝트 생성 → **SQL Editor**에서 테이블 2개 만들기:

```sql
create table board (
  id bigint generated always as identity primary key,
  nick text not null, level int not null, lifetime bigint not null,
  chuur int default 0, grads int default 0, updated_at timestamptz default now(),
  unique (nick)
);
create table pets (
  id bigint generated always as identity primary key,
  nick text not null, pet_name text not null, pet_kind text check (pet_kind in ('cat','dog')),
  level int not null, lifetime bigint not null, created_at timestamptz default now()
);
alter table board enable row level security;
alter table pets enable row level security;
create policy "read board" on board for select using (true);
create policy "read pets" on pets for select using (true);
create policy "upsert board" on board for insert with check (true);
create policy "insert pets" on pets for insert with check (true);
```

2. **Edge Functions**에 `board`(GET) · `pets`(POST) 두 함수를 배포해 `NYANG_ONLINE_ADAPTER.baseUrl`에 주소를 넣고 `enabled`를 `true`로 바꿉니다.
3. `updateRankLive()`에서 `adapter.fetchBoard()` 결과를 NPC 보드 아래에 그려 주면 됩니다. (현재 코드에는 호출부가 없습니다 — 켜기 전까지 완전 오프라인)

### 지켜야 할 선
- 게임 내 재화(냥코인·황금 츄르)는 **게임 내 가상 재화**이며 현금·보상과 교환하지 않습니다.
- 사진·실명·연락처 등 개인정보는 서버로 보내지 않습니다.
- 온라인 랭킹을 켜기 전까지 UI에 "온라인에서 실시간 순위" 같은 표현을 쓰지 않습니다.
