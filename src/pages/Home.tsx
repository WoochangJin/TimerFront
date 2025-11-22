import { useEffect, useRef, useState } from "react";


// =========================
// 공통 드래그 훅
// =========================
const useDraggable = (locked: boolean) => {
    const ref = useRef<HTMLDivElement | null>(null);

    const onMouseDown = (e: React.MouseEvent) => {

        // 🔒 잠겨있으면 이동 차단
        if (locked) return;

        const box = ref.current;
        if (!box) return;

        const startX = e.clientX;
        const startY = e.clientY;
        const rect = box.getBoundingClientRect();
        const offsetX = startX - rect.left;
        const offsetY = startY - rect.top;

        const onMove = (ev: MouseEvent) => {
            box.style.left = ev.clientX - offsetX + "px";
            box.style.top = ev.clientY - offsetY + "px";
        };

        const onUp = () => {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
        };

        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
    };

    return { ref, onMouseDown };
};

export default function Home() {

    const generateScramble = () => {
        const faces = ["R", "L", "U", "D", "F", "B"];
        const modifiers = ["", "'", "2"];

        const axis = {
            "R": 0, "L": 0,
            "U": 1, "D": 1,
            "F": 2, "B": 2,
        };

        const scramble = [];
        let lastFace = "";
        let lastAxis = -1;

        while (scramble.length < 20) {
            // eslint-disable-next-line react-hooks/purity
            const face = faces[Math.floor(Math.random() * faces.length)];
            // eslint-disable-next-line react-hooks/purity
            const mod = modifiers[Math.floor(Math.random() * modifiers.length)];

            // 같은 축(axis) 금지
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-expect-error
            if (axis[face] === lastAxis) continue;

            // 같은 면 금지
            if (face === lastFace) continue;

            // 통과
            scramble.push(face + mod);
            lastFace = face;
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-expect-error
            lastAxis = axis[face];
        }

        return scramble.join(" ");
    };


    const [scramble, setScramble] = useState(generateScramble());


    interface RecordType {
        minute: number;
        second: number;
        millisecond: number;
    }

    const toRecord = (t: number): RecordType => ({
        minute: Math.floor(t / 60000),
        second: Math.floor((t % 60000) / 1000),
        millisecond: Math.floor(t % 1000)
    });

    // 타이머 상태
    const [, setTime] = useState(0);
    const timeRef = useRef(0);
    const [running, setRunning] = useState(false);
    const [waiting, setWaiting] = useState(false);
    const [spaceDown, setSpaceDown] = useState(false);

    // 기록
    const [records, setRecords] = useState<RecordType[]>([]);
    const [scroll, setScroll] = useState<React.CSSProperties["overflowY"]>("hidden");

    //통계
    const [ao5, setAo5] = useState<number>(0);
    const [ao12, setAo12] = useState<number>(0);
    const [bo5, setBo5] = useState<number>(0);
    const [bo12, setBo12] = useState<number>(0);
    const [avg, setAvg] = useState<number>(0);

    // 추가된 통계
    const [lastSingle, setLastSingle] = useState<number>(0);
    const [bestSingle, setBestSingle] = useState<number>(0);
    const [mo3, setMo3] = useState<number>(0);
    const [bestMo3, setBestMo3] = useState<number>(0);

    const updateStats = () => {
        const times = records.map(r =>
          r.minute * 60000 + r.second * 1000 + r.millisecond
        );

        if (times.length === 0) return;

        // ===== 단일 기록 =====
        const last = times[times.length - 1];
        setLastSingle(last);
        setBestSingle(prev => prev === 0 ? last : Math.min(prev, last));

        // ===== mo3 =====
        if (times.length >= 3) {
            const last3 = times.slice(-3);
            const mo3Current = last3.reduce((a, b) => a + b, 0) / 3;
            setMo3(mo3Current);

            setBestMo3(prev => prev === 0 ? mo3Current : Math.min(prev, mo3Current));
        }

        // ===== Ao5 + 최고 Ao5 기록 저장 =====
        if (times.length >= 5) {
            const last5 = times.slice(-5);

            const ao5Current = (() => {
                const sorted = [...last5].sort((a, b) => a - b);
                const trimmed = sorted.slice(1, -1); // 최고/최악 제거
                return trimmed.reduce((sum, t) => sum + t, 0) / trimmed.length;
            })();

            setAo5(ao5Current);

            // ⭐ Bo5 = 지금까지 나온 모든 Ao5 중 최고기록
            setBo5(prev => prev === 0 ? ao5Current : Math.min(prev, ao5Current));
        }

        // ===== Ao12 + 최고 Ao12 기록 저장 =====
        if (times.length >= 12) {
            const last12 = times.slice(-12);

            const ao12Current = (() => {
                const sorted = [...last12].sort((a, b) => a - b);
                const trimmed = sorted.slice(1, -1);
                return trimmed.reduce((sum, t) => sum + t, 0) / trimmed.length;
            })();

            setAo12(ao12Current);

            // ⭐ Bo12 = 지금까지 나온 모든 Ao12 중 최고기록
            setBo12(prev => prev === 0 ? ao12Current : Math.min(prev, ao12Current));
        }

        // ===== 전체 평균 =====
        const avgCalc = times.reduce((s, t) => s + t, 0) / times.length;
        setAvg(avgCalc);
    };


    // 🔒 패널 이동 잠금 상태
    const [locked, setLocked] = useState(false);

    // 탭 상태 (useRef → 스페이스 눌러도 영향 없음)
    const tabScramble = useRef(false);
    const tabRecord   = useRef(false);
    const tabStat     = useRef(false);
    const tabSetting  = useRef(false);

    // 강제 렌더
    const [, forceUpdate] = useState(0);

    // 드래그 훅
    const dragScramble = useDraggable(locked);
    const dragRecord   = useDraggable(locked);
    const dragStat     = useDraggable(locked);
    const dragSetting  = useDraggable(locked);

    // 타이머
    const timerRef = useRef<number | null>(null);
    const lastTimeRef = useRef(0);

    useEffect(() => {
        if (running) {
            lastTimeRef.current = performance.now();
            timerRef.current = window.setInterval(() => {
                const now = performance.now();
                const diff = now - lastTimeRef.current;
                lastTimeRef.current = now;

                setTime(prev => {
                    const nt = prev + diff;
                    timeRef.current = nt;
                    return nt;
                });
            }, 1);
        } else {
            if (timerRef.current !== null) {
                clearInterval(timerRef.current);
                timerRef.current = null;
            }
        }

        return () => {
            if (timerRef.current !== null) clearInterval(timerRef.current);
        };
    }, [running]);

    // 스페이스 입력
    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if (e.code === "Space") {
                if (!spaceDown) {
                    setSpaceDown(true);

                    if (running) {
                        setRunning(false);
                        setRecords(p => [...p, toRecord(timeRef.current)]);
                        setScramble(generateScramble());
                    } else {
                        setTime(0);
                        timeRef.current = 0;
                        setWaiting(true);
                    }
                }
            }
        };

        const up = (e: KeyboardEvent) => {
            if (e.code === "Space") {
                if (spaceDown) {
                    setSpaceDown(false);

                    if (waiting) {
                        setWaiting(false);
                        setRunning(true);
                    }
                    updateStats();
                }
            }
        };

        window.addEventListener("keydown", down);
        window.addEventListener("keyup", up);

        return () => {
            window.removeEventListener("keydown", down);
            window.removeEventListener("keyup", up);
        };
    }, [running, spaceDown, waiting]);

     
    const current = toRecord(timeRef.current);

    // 탭 토글
    const toggleScramble = () => {
        tabScramble.current = !tabScramble.current;
        forceUpdate(x => x + 1);
    };
    const toggleRecord = () => {
        tabRecord.current = !tabRecord.current;
        forceUpdate(x => x + 1);
    };
    const toggleStat = () => {
        tabStat.current = !tabStat.current;
        forceUpdate(x => x + 1);
    };
    const toggleSetting = () => {
        tabSetting.current = !tabSetting.current;
        forceUpdate(x => x + 1);
    };

    // 밀리초 → mm:ss.mmm 문자열로 변환
    const format = (ms: number) => {
        if (ms === undefined || ms === null) return "-";
        if (ms <= 0) return "-";

        const m = Math.floor(ms / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        const mm = Math.floor(ms % 1000);

        return (m > 0 ? `${m}:` : "") +
          `${s.toString().padStart(2,"0")}.${mm.toString().padStart(3,"0")}`;
    };


    return (
      <div className="Main">

          {/* 스크램블 */}
          <div
             
            className={`Scramble ${tabScramble.current ? "show" : "hide"}`}
             
            ref={dragScramble.ref}
             
            onMouseDown={dragScramble.onMouseDown}
            style={{ position: "absolute" }}
          >
              {scramble}
          </div>

          {/* 타이머 */}
          <div className="TimeBox">
              <div className="MainArea">
                  <div
                    className="Time"
                    style={{ color: waiting ? "lawngreen" : "" }}
                  >
                      {current.minute > 0 && (
                        <>
                            {current.minute.toString().padStart(2, "0")}:
                        </>
                      )}
                      {current.second.toString().padStart(2, "0")}.
                      {current.millisecond.toString().padStart(3, "0")}
                  </div>
              </div>
          </div>

          {/* 버튼 패널 */}
          <div className="Panel">
              <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={toggleScramble}>스크램블</button>
              <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={toggleRecord}>기록</button>
              <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={toggleStat}>통계</button>
              <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={toggleSetting}>설정</button>

              {/* 🔒 lock 버튼 */}
              <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => setLocked(prev => !prev)}>
                  {locked ? "unlock" : "lock"}
              </button>
          </div>

          {/* 기록 */}
          <div
             
            className={`TimeList ${tabRecord.current ? "show" : "hide"}`}
            style={{ overflowY: scroll, position: "absolute" }}
            onMouseOver={() => setScroll("auto")}
            onMouseLeave={() => setScroll("hidden")}
             
            ref={dragRecord.ref}
             
            onMouseDown={dragRecord.onMouseDown}
          >
              {[...records].reverse().map((rec, idx) => (
                <div className="Records" key={idx}>
                    <div className="RecordIdx">{records.length - idx}</div>

                    {rec.minute > 0 && (
                      <div className="RecordMin">
                          {rec.minute.toString().padStart(2, "0")}:
                      </div>
                    )}

                    <div className="Record">
                        {rec.second.toString().padStart(2, "0")}.
                        {rec.millisecond.toString().padStart(3, "0")}
                    </div>
                </div>
              ))}
          </div>

          {/* 통계 */}
          <div
             
            className={`StatBox ${tabStat.current ? "show" : "hide"}`}
             
            ref={dragStat.ref}
             
            onMouseDown={dragStat.onMouseDown}
            style={{ position: "absolute" }}
          >
              <div className="StatBoxContentDiv">

                  {/* 헤더 */}
                  <div className="stat-row stat-header">
                      <div className="stat-label"></div>
                      <div className="stat-head-item">Single</div>
                      <div className="stat-head-item">mo3</div>
                      <div className="stat-head-item">ao5</div>
                      <div className="stat-head-item">ao12</div>
                      <div className="stat-head-item">전체</div>
                  </div>

                  {/* 현재 */}
                  <div className="stat-row">
                      <div className="stat-label">현재</div>
                      <div className="stat-item">{format(lastSingle)}</div>
                      <div className="stat-item">{format(mo3)}</div>
                      <div className="stat-item">{format(ao5)}</div>
                      <div className="stat-item">{format(ao12)}</div>
                      <div className="stat-item">{format(avg)}</div>
                  </div>

                  {/* 최고 */}
                  <div className="stat-row">
                      <div className="stat-label">최고</div>
                      <div className="stat-item">{format(bestSingle)}</div>
                      <div className="stat-item">{format(bestMo3)}</div>
                      <div className="stat-item">{format(bo5)}</div>
                      <div className="stat-item">{format(bo12)}</div>
                      <div className="stat-item">-</div>
                  </div>

              </div>


          </div>

          {/* 설정 */}
          <div
             
            className={`SettingBox ${tabSetting.current ? "show" : "hide"}`}
             
            ref={dragSetting.ref}
             
            onMouseDown={dragSetting.onMouseDown}
            style={{ position: "absolute" }}
          >
              설정 UI 준비중
          </div>

      </div>
    );
}
