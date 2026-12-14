/* MonoMint · Invisible Work Receipt — the 36 tasks (v1.0.0)
   Content only, no DOM: 6 areas x 6 tasks, Korean and English side by side.
   steps  = the stages this task really has (notice · plan · do). A task such as
            "decide the week's dinners" ends at planning, so it has no "do".
   done   = the "standard card": one sentence on what "done" looks like, printed
            with each of the five tasks to hand over.
   Wording rule (spec §7-6, §10): no ranking, no blame, no gendered roles. */
(function (root) {
  'use strict';
  var A = { notice: true, plan: true, do: true };
  var NP = { notice: true, plan: true, do: false };
  var ND = { notice: true, plan: false, do: true };

  var AREAS = ['planning', 'remembering', 'buying', 'scheduling', 'emotional', 'admin'];
  var AREA_LABEL = {
    planning: { ko: '계획', en: 'Planning' },
    remembering: { ko: '기억', en: 'Remembering' },
    buying: { ko: '구매', en: 'Buying' },
    scheduling: { ko: '일정', en: 'Scheduling' },
    emotional: { ko: '정서 노동', en: 'Emotional work' },
    admin: { ko: '가족 행정', en: 'Household admin' }
  };

  function T(id, area, steps, ko, en, dko, den) {
    return { id: id, area: area, steps: steps, ko: ko, en: en, done: { ko: dko, en: den } };
  }

  var TASKS = [
    T('plan-01', 'planning', NP, '이번 주 저녁 메뉴를 정한다', "Decides this week's dinners",
      '일주일 저녁 메뉴가 정해져 모두가 볼 수 있는 곳에 적혀 있다.', "The week's dinners are decided and written where everyone can see them."),
    T('plan-02', 'planning', NP, '주말에 무엇을 할지 정한다', 'Plans what the weekend looks like',
      '금요일 저녁까지 주말 계획이 정해져 모두가 알고 있다.', 'By Friday evening the weekend plan is set and everyone knows it.'),
    T('plan-03', 'planning', A, '명절·가족 행사 준비를 계획하고 챙긴다', 'Plans and runs holidays and family gatherings',
      '날짜·장소·준비물·누가 무엇을 맡는지가 한 장에 정리되어 있다.', 'Date, place, what to bring and who does what fit on one page.'),
    T('plan-04', 'planning', A, '여행·외출 짐 목록을 만들고 챙긴다', 'Makes the packing list for trips and outings',
      '출발 전날 밤, 목록에 있는 짐이 모두 가방에 들어 있다.', 'The night before leaving, everything on the list is in the bag.'),
    T('plan-05', 'planning', A, '계절이 바뀔 때 옷과 이불을 바꿔 정리한다', 'Swaps clothes and bedding when the season changes',
      '이번 계절 옷과 이불이 꺼내져 있고, 지난 계절 것은 세탁해 넣어 두었다.', "This season's clothes and bedding are out; last season's are washed and stored."),
    T('plan-06', 'planning', NP, '대청소 날을 잡고 순서를 정한다', 'Sets the big-clean day and the order of jobs',
      '날짜와 구역별 담당이 정해져 달력에 올라가 있다.', 'The date and who takes which room are on the calendar.'),

    T('mem-01', 'remembering', A, '가족·지인의 생일과 기념일을 기억하고 챙긴다', 'Remembers birthdays and anniversaries and marks them',
      '한 주 전에 알림이 있고, 당일에 연락이나 선물이 간다.', 'There is a reminder a week ahead, and a message or gift goes out on the day.'),
    T('mem-02', 'remembering', NP, '떨어져 가는 생필품을 알아챈다', 'Notices when staples are running low',
      '다 떨어지기 전에 장보기 목록에 올라가 있다.', 'It is on the shopping list before it runs out.'),
    T('mem-03', 'remembering', A, '아이나 가족의 준비물과 과제를 챙긴다', 'Keeps track of what the kids or family need to bring',
      '전날 저녁까지 준비물이 현관에 놓여 있다.', 'By the evening before, it is ready by the door.'),
    T('mem-04', 'remembering', ND, '빌린 것과 돌려줄 것을 기억한다', 'Remembers what was borrowed and needs to go back',
      '빌린 것은 약속한 날까지 돌려주었다.', 'Borrowed things are back by the day agreed.'),
    T('mem-05', 'remembering', A, '반려동물·식물을 돌볼 때를 기억한다', 'Remembers when pets or plants need care',
      '먹이·물·병원 일정이 빠짐없이 지켜지고 있다.', 'Food, water and vet visits happen on time, every time.'),
    T('mem-06', 'remembering', NP, '고장 난 곳과 고칠 것을 기억해 둔다', 'Keeps track of what is broken and needs fixing',
      '고칠 것 목록이 있고, 하나씩 언제 고칠지 적혀 있다.', 'There is a fix-it list with a date next to each item.'),

    T('buy-01', 'buying', NP, '장보기 목록을 만든다', 'Writes the grocery list',
      '장 보러 가기 전에 목록이 완성되어 공유되어 있다.', 'The list is finished and shared before anyone goes shopping.'),
    T('buy-02', 'buying', A, '장을 보거나 온라인으로 주문한다', 'Does the shopping or orders online',
      '목록에 있는 것이 정해진 날까지 집에 들어와 정리되어 있다.', 'Everything on the list is home and put away by the agreed day.'),
    T('buy-03', 'buying', A, '선물을 고르고 산다', 'Chooses and buys gifts',
      '행사 사흘 전까지 선물이 준비되어 있다.', 'The gift is ready three days before the occasion.'),
    T('buy-04', 'buying', A, '옷과 신발 크기가 맞는지 확인하고 산다', 'Checks sizes and buys clothes and shoes',
      '작아진 옷을 미리 알아채고, 맞는 크기로 바꿔 두었다.', 'Outgrown clothes are spotted early and replaced in the right size.'),
    T('buy-05', 'buying', ND, '세제·휴지 같은 생활용품을 채워 둔다', 'Restocks cleaning supplies and toilet paper',
      '여분이 하나씩 늘 자리에 있다.', 'There is always one spare in its place.'),
    T('buy-06', 'buying', A, '가전·가구처럼 큰 물건을 비교하고 고른다', 'Compares and chooses big purchases',
      '후보 세 개와 고른 이유가 정리되어 함께 결정했다.', 'Three options and the reason for the pick are written down, and it was decided together.'),

    T('sch-01', 'scheduling', A, '병원·치과 예약을 잡는다', 'Books doctor and dentist visits',
      '정기 검진 날짜가 잡혀 있고, 전날 알림이 있다.', 'Check-ups are booked with a reminder the day before.'),
    T('sch-02', 'scheduling', A, '가족 일정을 한 달력에 모은다', 'Keeps one shared family calendar',
      '이번 주 일정이 모두 한 달력에 있고 모두가 볼 수 있다.', "This week's plans are all in one calendar everyone can see."),
    T('sch-03', 'scheduling', A, '학교·학원·돌봄 일정을 맞춘다', 'Coordinates school, classes and care',
      '누가 언제 데려다주고 데려오는지가 주 단위로 정해져 있다.', 'Who drops off and picks up is settled for the week.'),
    T('sch-04', 'scheduling', A, '수리 기사·택배·방문 일정을 맞춘다', 'Arranges repair visits and deliveries',
      '방문 날짜와 집에 있을 사람이 정해져 있다.', 'The visit date and who will be home are settled.'),
    T('sch-05', 'scheduling', A, '모임 날짜를 정하고 모두에게 알린다', 'Sets dates for get-togethers and tells everyone',
      '날짜와 장소가 정해져 모든 사람이 답을 했다.', 'Date and place are set and everyone has replied.'),
    T('sch-06', 'scheduling', NP, '이번 주 누가 무엇을 할지 나눈다', "Works out who does what this week",
      '일요일 저녁에 이번 주 분담이 정해져 적혀 있다.', "On Sunday evening this week's split is agreed and written down."),

    T('emo-01', 'emotional', ND, '집에서 누가 힘든 날인지 먼저 알아챈다', 'Notices first when someone at home is having a hard day',
      '알아챈 날, 짧게라도 안부를 묻고 이야기를 들었다.', 'On the day it is noticed, someone asks and listens, even briefly.'),
    T('emo-02', 'emotional', A, '양쪽 집안 어른께 안부 연락을 한다', "Keeps in touch with both families' elders",
      '정한 주기에 맞춰 연락이 가고 있다.', 'Calls or messages go out on the rhythm agreed.'),
    T('emo-03', 'emotional', ND, '서운한 일이 생기면 대화를 먼저 꺼낸다', 'Starts the conversation when something feels off',
      '그 주 안에 이야기할 시간을 따로 잡았다.', 'A time to talk is set within the same week.'),
    T('emo-04', 'emotional', ND, '고마움·축하·위로 인사를 챙긴다', 'Sends thank-yous, congratulations and condolences',
      '소식을 들은 그 주 안에 인사가 나갔다.', 'The note goes out the same week the news arrives.'),
    T('emo-05', 'emotional', ND, '가족의 걱정과 고민을 들어 준다', 'Listens when someone at home is worried',
      '끝까지 듣고, 필요한 도움을 함께 정했다.', 'They are heard to the end and the help they need is agreed together.'),
    T('emo-06', 'emotional', A, '친구·이웃과의 관계를 이어 간다', 'Keeps up friendships and neighbour ties for the household',
      '한 달에 한 번은 먼저 연락하거나 만날 약속을 잡는다.', 'Once a month someone reaches out or sets a meet-up.'),

    T('adm-01', 'admin', A, '공과금과 고정 지출 납부를 챙긴다', 'Keeps track of bills and fixed payments',
      '납부일 전에 모두 냈고, 자동이체가 맞는지 확인했다.', 'Everything is paid before the due date and autopay is checked.'),
    T('adm-02', 'admin', A, '보험·통신·구독 갱신을 확인한다', 'Checks insurance, phone and subscription renewals',
      '갱신 한 달 전에 계속할지 바꿀지 정했다.', 'A month before renewal, keep or change is decided.'),
    T('adm-03', 'admin', ND, '서류와 증명서를 찾고 정리해 둔다', 'Finds and files papers and certificates',
      '필요한 서류가 한 곳에 있어 5분 안에 찾을 수 있다.', 'The papers live in one place and can be found in five minutes.'),
    T('adm-04', 'admin', A, '세금·연말정산 자료를 모은다', 'Gathers the tax paperwork',
      '마감 일주일 전에 자료가 모두 모여 있다.', 'Everything is gathered a week before the deadline.'),
    T('adm-05', 'admin', A, '학교·관공서 서류와 신청을 처리한다', 'Handles school and government forms',
      '마감 전에 제출했고 확인 문자나 메일을 받았다.', 'It is submitted before the deadline and a confirmation has come back.'),
    T('adm-06', 'admin', ND, '비상 연락처와 집 관련 계정 정보를 관리한다', 'Keeps the emergency contacts and household account list',
      '목록이 최신이고, 함께 사는 사람 모두가 어디 있는지 안다.', 'The list is current and everyone at home knows where it is.')
  ];

  /* Three ways to open the talk about the five. Said as "we", never "you". */
  var STARTERS = [
    { ko: '이 다섯 개 중에 하나만 먼저 바꿔 볼까?', en: 'Shall we pick just one of these five to change first?' },
    { ko: '이 일이 ‘다 됐다’는 건 우리한테 어떤 모습이야?', en: "What does 'done' look like for this one, for us?" },
    { ko: '맡는 사람이 알아차리는 것부터 끝까지 맡는 걸로 하자.', en: "Let's make it whole: whoever takes it notices, plans and does it." }
  ];

  root.InvisibleData = { AREAS: AREAS, AREA_LABEL: AREA_LABEL, TASKS: TASKS, STARTERS: STARTERS, STEPS: ['notice', 'plan', 'do'] };
})(typeof window !== 'undefined' ? window : globalThis);
