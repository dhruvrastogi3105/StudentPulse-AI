import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  Play,
  Send,
  BookOpen,
  ChevronRight,
  Award,
  Clock,
  Lightbulb,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { InterviewSession, InterviewQuestion, Role, SkillItem } from "../types";
import { api } from "../services/api";
import { getUserAIConfig, setUserAIConfig, UserAIProvider } from "../services/aiClient";

interface InterviewPracticePageProps {
  activeRoleId?: string;
  activeRoleTitle?: string;
  roles: Role[];
  onDataChanged: (toastMsg?: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const InterviewPracticePage: React.FC<InterviewPracticePageProps> = ({
  activeRoleId,
  activeRoleTitle,
  roles,
  onDataChanged,
  onNotify,
}) => {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [activeSession, setActiveSession] = useState<InterviewSession | null>(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState<number>(0);
  const [studentAnswerText, setStudentAnswerText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(activeRoleId || "role-swe");
  const [selectedSkillId, setSelectedSkillId] = useState<string>("");
  const [showHint, setShowHint] = useState(false);
  const [activeTab, setActiveTab] = useState<"practice" | "history">("practice");
  const [showSessionSummary, setShowSessionSummary] = useState(false);

  // Optional Timer (seconds)
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(120);

  // Optional AI Provider Key (stored only in browser sessionStorage)
  const [aiProvider, setAiProvider] = useState<UserAIProvider>(() => getUserAIConfig().provider);
  const [aiApiKey, setAiApiKey] = useState<string>(() => getUserAIConfig().apiKey);

  // Optional Voice Input (Web Speech API)
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const speechSupported =
    typeof window !== "undefined" &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  useEffect(() => {
    if (activeRoleId) setSelectedRoleId(activeRoleId);
  }, [activeRoleId]);

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (!timerEnabled || !activeSession) return;
    const currentQ = activeSession.questions[currentQuestionIdx];
    const alreadyAnswered =
      currentQ &&
      (currentQ.not_scored || (currentQ.score !== null && currentQ.score !== undefined));
    if (alreadyAnswered) return;

    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerEnabled, activeSession, currentQuestionIdx]);

  const stopVoice = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const toggleVoice = () => {
    if (!speechSupported) {
      onNotify("Voice input is not supported in this browser. Use typing instead.", true);
      return;
    }
    if (isListening) {
      stopVoice();
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (event: any) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + " ";
      }
      setStudentAnswerText(transcript.trim());
    };
    rec.onerror = () => {
      setIsListening(false);
      onNotify("Microphone unavailable. Continue typing your answer.", true);
    };
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const loadSessions = async () => {
    try {
      const [sessList, skillList] = await Promise.all([
        api.getInterviewSessions(),
        api.getSkills(),
      ]);
      setSessions(sessList);
      setSkills(skillList);
      if (sessList.length > 0 && !activeSession) {
        setActiveSession(sessList[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleStartSession = async () => {
    stopVoice();
    setIsStarting(true);
    try {
      const sess = await api.startInterview({
        roleId: selectedRoleId,
        target_skill_id: selectedSkillId || undefined,
        mode: "comprehensive",
      });
      setActiveSession(sess);
      setCurrentQuestionIdx(0);
      setStudentAnswerText("");
      setShowHint(false);
      setSecondsLeft(120);
      setShowSessionSummary(false);
      setActiveTab("practice");
      await loadSessions();
      onDataChanged(`Started 5-question interview for ${sess.target_role}.`);
    } catch (err: any) {
      onNotify("Error starting session: " + err.message, true);
    } finally {
      setIsStarting(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!activeSession || !activeSession.questions[currentQuestionIdx]) return;
    stopVoice();
    const currentQ = activeSession.questions[currentQuestionIdx];
    setIsSubmitting(true);
    try {
      const result = await api.submitAnswer(
        activeSession.id,
        currentQ.id,
        studentAnswerText
      );
      setActiveSession(result.session);
      await loadSessions();
      if (result.followupAdded) {
        onDataChanged("Answer scored <= 40. Added a simpler follow-up question next.");
      } else if (result.question.not_scored) {
        onNotify("AI judging failed — answer saved as 'Not scored'.", true);
      } else {
        onDataChanged("Answer evaluated and readiness updated.");
      }
    } catch (err: any) {
      onNotify("Error evaluating response: " + err.message, true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNextQuestion = () => {
    if (!activeSession) return;
    stopVoice();
    if (currentQuestionIdx < activeSession.questions.length - 1) {
      const nextIdx = currentQuestionIdx + 1;
      setCurrentQuestionIdx(nextIdx);
      setStudentAnswerText(activeSession.questions[nextIdx]?.student_answer || "");
      setShowHint(false);
      setSecondsLeft(120);
    } else {
      setShowSessionSummary(true);
    }
  };

  const currentQ: InterviewQuestion | undefined = activeSession?.questions[currentQuestionIdx];
  const isAnswered = Boolean(
    currentQ &&
      (currentQ.not_scored ||
        (currentQ.score !== null && currentQ.score !== undefined))
  );
  const answeredCount =
    activeSession?.questions.filter(
      (q) => q.not_scored || (q.score !== null && q.score !== undefined)
    ).length || 0;
  const totalCount = activeSession?.questions.length || 1;
  const progressPct = Math.round((answeredCount / totalCount) * 100);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {sessions.length} saved session{sessions.length === 1 ? "" : "s"} • Adaptive 5-question priority algorithm
        </p>
        <div className="inline-flex bg-white dark:bg-navy-900 p-1 rounded-lg border border-slate-200 dark:border-navy-700 text-xs self-start sm:self-auto">
          <button
            onClick={() => setActiveTab("practice")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === "practice"
                ? "bg-teal-600 text-white"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Interview Studio
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === "history"
                ? "bg-teal-600 text-white"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            History ({sessions.length})
          </button>
        </div>
      </div>

      {activeTab === "history" ? (
        <div className="space-y-3">
          {sessions.map((sess) => (
            <button
              key={sess.id}
              type="button"
              onClick={() => {
                setActiveSession(sess);
                setCurrentQuestionIdx(0);
                setStudentAnswerText(sess.questions[0]?.student_answer || "");
                setShowSessionSummary(false);
                setActiveTab("practice");
              }}
              className="w-full text-left bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-5 hover:border-teal-500/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    {sess.target_role}
                  </span>
                  {sess.is_demo && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      Demo
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {sess.provider_used}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{sess.summary}</p>
                <div className="text-[11px] text-slate-400 mt-1.5">
                  {sess.created_at.slice(0, 10)} • {sess.questions.length} questions
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Weighted Score</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {sess.overall_score !== null ? `${sess.overall_score}%` : "Not scored"}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400" />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Controls */}
          <div className="lg:col-span-4 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-6 space-y-4 h-fit shadow-card">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-navy-800">
              <Play className="w-4 h-4 text-teal-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Configure Interview
              </h2>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Target Role
                </label>
                <select
                  value={selectedRoleId}
                  onChange={(e) => setSelectedRoleId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-lg text-slate-900 dark:text-slate-100 outline-none focus:border-teal-500"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Priority Skill Boost (Optional)
                </label>
                <select
                  value={selectedSkillId}
                  onChange={(e) => setSelectedSkillId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-lg text-slate-900 dark:text-slate-100 outline-none focus:border-teal-500"
                >
                  <option value="">Auto-prioritize by gap & weight</option>
                  {skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 cursor-pointer">
                <span className="font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-teal-500" />
                  2-minute question timer
                </span>
                <input
                  type="checkbox"
                  checked={timerEnabled}
                  onChange={(e) => setTimerEnabled(e.target.checked)}
                  className="rounded text-teal-600"
                />
              </label>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 space-y-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300">
                  AI Question & Judging Source
                </label>
                <select
                  value={aiProvider}
                  onChange={(e) => {
                    const next = e.target.value as UserAIProvider;
                    setAiProvider(next);
                    setUserAIConfig({ provider: next, apiKey: aiApiKey });
                  }}
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-lg text-slate-900 dark:text-slate-100 outline-none"
                >
                  <option value="netlify">Netlify Function / Randomized Bank</option>
                  <option value="gemini">Gemini API Key (Session Only)</option>
                  <option value="openai">ChatGPT / OpenAI Key (Session Only)</option>
                </select>
                {(aiProvider === "gemini" || aiProvider === "openai") && (
                  <input
                    type="password"
                    value={aiApiKey}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAiApiKey(val);
                      setUserAIConfig({ provider: aiProvider, apiKey: val });
                    }}
                    placeholder={
                      aiProvider === "gemini"
                        ? "Paste Gemini API key (never saved to code)"
                        : "Paste OpenAI sk-... key (never saved to code)"
                    }
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-700 rounded-lg text-slate-900 dark:text-slate-100 outline-none"
                  />
                )}
              </div>

              <button
                type="button"
                onClick={handleStartSession}
                disabled={isStarting}
                className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Mic className="w-4 h-4" />
                {isStarting ? "Generating 5 Questions..." : "Start 5-Question Interview"}
              </button>
            </div>
          </div>

          {/* Right Question / Result Studio */}
          <div className="lg:col-span-8">
            {activeSession && showSessionSummary ? (
              <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-6 space-y-5 shadow-card">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-navy-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Interview Summary — {activeSession.target_role}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {activeSession.provider_used}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Weighted Score</div>
                    <div className="text-2xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                      {activeSession.overall_score !== null
                        ? `${activeSession.overall_score}%`
                        : "Not scored"}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {activeSession.questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          Q{idx + 1}. {q.skill_name} ({q.category} • {q.difficulty})
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {q.next_steps || q.question_text}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentQuestionIdx(idx);
                          setStudentAnswerText(q.student_answer || "");
                          setShowSessionSummary(false);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-navy-700 text-xs font-semibold shrink-0 hover:bg-slate-100 dark:hover:bg-navy-800"
                      >
                        {q.not_scored
                          ? "Not scored"
                          : q.score !== null && q.score !== undefined
                          ? `${q.score}% • Review`
                          : "Answer"}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleStartSession}
                    className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Start New Session
                  </button>
                </div>
              </div>
            ) : activeSession && currentQ ? (
              <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-6 space-y-5 shadow-card">
                {/* Progress Bar & Metadata */}
                <div className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-navy-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-500/10 px-2.5 py-0.5 rounded-full border border-teal-500/25">
                        Question {currentQuestionIdx + 1} of {activeSession.questions.length}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                        {currentQ.skill_name}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300">
                        {currentQ.category} • {currentQ.difficulty}
                      </span>
                      {currentQ.is_fallback_question && (
                        <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          Question Bank
                        </span>
                      )}
                    </div>

                    {timerEnabled && !isAnswered && (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-mono px-2.5 py-1 rounded-lg border ${
                          secondsLeft <= 20
                            ? "border-amber-500/40 text-amber-600 dark:text-amber-300 bg-amber-500/10"
                            : "border-slate-200 dark:border-navy-700 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {formatTime(secondsLeft)}
                      </span>
                    )}
                  </div>

                  <div className="w-full h-1.5 bg-slate-200 dark:bg-navy-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-500 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Question Text & Hint */}
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white leading-relaxed">
                    {currentQ.question_text}
                  </h3>
                  {currentQ.hint && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => setShowHint((v) => !v)}
                        className="text-xs font-medium text-teal-600 dark:text-teal-400 inline-flex items-center gap-1.5 hover:underline"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        {showHint ? "Hide Hint" : "Show Hint"}
                      </button>
                      {showHint && (
                        <div className="mt-2 p-3 bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 rounded-lg text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                          <BookOpen className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
                          <span>{currentQ.hint}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Answer Input (Voice + Typing) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="interview-answer-box"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Your Answer (Self-entered)
                    </label>
                    {!isAnswered && (
                      <button
                        type="button"
                        onClick={toggleVoice}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border transition-colors ${
                          isListening
                            ? "bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300"
                            : "bg-slate-100 dark:bg-navy-950 border-slate-300 dark:border-navy-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-navy-800"
                        }`}
                      >
                        {isListening ? (
                          <>
                            <MicOff className="w-3.5 h-3.5" />
                            Stop Voice
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5 text-teal-500" />
                            Voice Input
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <textarea
                    id="interview-answer-box"
                    rows={5}
                    value={
                      isAnswered
                        ? currentQ.student_answer ?? studentAnswerText
                        : studentAnswerText
                    }
                    onChange={(e) => setStudentAnswerText(e.target.value)}
                    disabled={isAnswered}
                    placeholder="Type or dictate your answer. Blank or 'I don't know' receives 0."
                    className="w-full p-3.5 bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-teal-500 outline-none leading-relaxed disabled:opacity-80"
                  />

                  {!isAnswered && (
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                      <span className="text-[11px] text-slate-500">
                        Tip: Cite concrete metrics, trade-offs, or a project example.
                      </span>
                      <button
                        type="button"
                        onClick={handleSubmitAnswer}
                        disabled={isSubmitting}
                        className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {isSubmitting ? "Evaluating..." : "Submit Answer"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Result Screen */}
                {isAnswered && (
                  <div className="p-5 bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 rounded-xl space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-navy-800">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-teal-500" />
                        <span className="font-semibold text-xs text-slate-900 dark:text-white">
                          Explainable Evaluation
                        </span>
                      </div>
                      {currentQ.not_scored ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                          Not scored (AI offline)
                        </span>
                      ) : (
                        <span className="text-lg font-bold text-teal-600 dark:text-teal-400 font-mono">
                          {currentQ.score}%
                        </span>
                      )}
                    </div>

                    {currentQ.criterion_scores && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {[
                          ["Accuracy", currentQ.criterion_scores.accuracy, currentQ.criterion_scores.accuracy_quote],
                          ["Relevance", currentQ.criterion_scores.relevance, currentQ.criterion_scores.relevance_quote],
                          ["Clarity", currentQ.criterion_scores.clarity, currentQ.criterion_scores.clarity_quote],
                          ["Examples", currentQ.criterion_scores.examples, currentQ.criterion_scores.examples_quote],
                        ].map(([label, val, quote]) => (
                          <div
                            key={String(label)}
                            className="p-3 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-lg"
                          >
                            <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-white mb-1">
                              <span>{label}</span>
                              <span className="font-mono text-teal-600 dark:text-teal-400">
                                {val} / 5
                              </span>
                            </div>
                            <p className="text-slate-500 dark:text-slate-400 italic">
                              “{quote || "No quote available"}”
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {(currentQ.strongest_line || currentQ.weakest_line) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-lg bg-teal-500/10 border border-teal-500/25">
                          <div className="font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1.5 mb-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Strongest Line
                          </div>
                          <p className="text-slate-700 dark:text-slate-200">
                            {currentQ.strongest_line || "—"}
                          </p>
                        </div>
                        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25">
                          <div className="font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5 mb-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Weakest Line
                          </div>
                          <p className="text-slate-700 dark:text-slate-200">
                            {currentQ.weakest_line || "—"}
                          </p>
                        </div>
                      </div>
                    )}

                    {currentQ.better_sample_answer && (
                      <div className="p-3.5 bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 rounded-lg text-xs">
                        <div className="font-semibold text-slate-900 dark:text-white mb-1">
                          Better Sample Answer
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {currentQ.better_sample_answer}
                        </p>
                      </div>
                    )}

                    {currentQ.next_steps && (
                      <div className="p-3.5 bg-teal-500/10 border border-teal-500/25 rounded-lg text-xs text-teal-800 dark:text-teal-200">
                        <strong className="block mb-0.5">What to Practise Next</strong>
                        {currentQ.next_steps}
                      </div>
                    )}

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                      >
                        {currentQuestionIdx < activeSession.questions.length - 1
                          ? "Next Question"
                          : "View Session Summary"}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-10 text-center bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-xl text-xs text-slate-500">
                Select a role and start a 5-question interview session on the left.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
