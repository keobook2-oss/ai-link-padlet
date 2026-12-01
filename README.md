# ✨ AI 링크 패들렛 (AI Link Padlet)

AI로 만든 웹 앱, 도구, 프롬프트, 참고 자료 링크를 패들렛(Padlet) 형태로 한곳에 모아두고 실시간으로 관리할 수 있는 정적 웹 앱입니다.

## 주요 기능
- **패들렛 스타일 보드**: `월(그리드)` 보기와 `선반(카테고리별 컬럼)` 보기 전환
- **카드 커스터마이징**: 6가지 파스텔 카드 색상, 상단 고정(📌), 작성자 표시, 좋아요(❤️)
- **검색 및 필터**: 키워드 검색, 카테고리 필터, AI 도구(Gemini, Claude, ChatGPT, v0, Bolt, Lovable, Cursor 등) 필터
- **실시간 동기화**: Supabase(`ai_link_cards` 테이블) Realtime 연동으로 여러 기기·탭에서 즉시 반영
- **배경 테마**: 도트 그리드 / 따뜻한 코르크 / 다크 모드 지원
- **원클릭 링크 복사 & 파비콘 자동 표시**

## GitHub Pages 배포 방법
이 프로젝트는 별도 빌드 과정(`npm install` 등) 없이 **HTML/CSS/JS**만으로 동작합니다.
1. GitHub 저장소 페이지에서 **Settings → Pages**로 이동합니다.
2. **Source**를 `Deploy from a branch`로 선택하고, Branch를 `main` / `/ (root)`로 지정한 뒤 **Save**를 누릅니다.
3. 잠시 후 생성되는 `https://keobook2-oss.github.io/ai-link-padlet/` 주소로 바로 접속할 수 있습니다.

## Supabase 연동 정보
- **테이블**: `public.ai_link_cards`
- **설정 파일**: `config.js`
