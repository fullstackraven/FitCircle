import type { Workout } from '@/hooks/use-workouts';
import { type ExerciseDetails } from '@/lib/routine-planning';
import { FormScreen } from '@/components/forms/form-page';
import { useRouteState, useRouteForm, openFormFromPage } from '@/components/forms/FormNavigation';
import { focusDashboardOnOpen, returnDashboardFocus } from '@/lib/dashboard-navigation';
import { DashboardMenu } from '@/components/DashboardMenu';
import { VersionLabel } from "@/components/VersionLabel";
import { AppHeader } from "@/components/AppHeader";
import { useState, useEffect, useRef } from 'react';
import { ListTodo, Edit, Undo2, Trash2, CalendarDays, CheckCircle, Scale, Settings, Menu, User, Clock, Target, TrendingUp, Calculator, UtensilsCrossed, Play, Pause, Square, StopCircle, RotateCcw, ChevronDown, ChevronUp, ChevronRight, Timer, Activity, Brain, Droplet } from 'lucide-react';
import { useWellnessClock } from '@/hooks/use-preserved-wellness';
import { AtAGlance } from '@/components/AtAGlance';
import { useLocation } from 'wouter';
import { useWorkouts } from '@/hooks/use-workouts';
import { useControls } from '@/hooks/use-controls';
import { useTimer } from '@/hooks/use-timer';
import { useWorkoutDuration } from '@/hooks/use-workout-duration';
import { useToast } from '@/hooks/use-toast';
import { WorkoutEditor } from '@/components/workout-editor';
import { ProgressCircle } from '@/components/progress-circle';
import QuoteOfTheDay from '@/components/QuoteOfTheDay';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { TimerWheel } from '@/components/TimerWheel';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { GoalCircle } from '@/components/GoalCircle';
import { getColorClass } from '@/lib/color-utils';


export default function Home() {
  const [, navigate] = useLocation();
  const { isQuoteHidden, isTodaysTotalsHidden, isRecentActivityHidden } = useControls();
  const { toast } = useToast();

  const {
    addWorkout,
    incrementWorkout,
    decrementWorkout,
    deleteWorkout,
    updateWorkout,
    getTodaysTotals,
    getRecentActivity,
    getAvailableColors,
    getWorkoutArray,
    getJournalEntry,
    getPlannedExercises,
    getRoutineArray,
    saveExercise
  } = useWorkouts();

  const { timerState, startTimer, startTimerFromSeconds, pauseTimer, resumeTimer, resetTimer, formatTime, getProgress } = useTimer();
  const { 
    isActive: isWorkoutActive, 
    isPaused: isWorkoutPaused, 
    startWorkout, 
    stopWorkout, 
    resetWorkout, 
    pauseWorkout, 
    resumeWorkout, 
    getCurrentSessionDuration 
  } = useWorkoutDuration();


  const [isWorkoutPageOpen, setWorkoutPageOpen] = useRouteForm('workout');
  const [clickingWorkout, setClickingWorkout] = useState<string | null>(null);
  const [editingWorkout, setEditingWorkout] = useRouteState<Workout | null>('editingWorkout', null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [userName, setUserName] = useState(() => localStorage.getItem('fitcircle_username') || 'User');
  const [isManageOpen, setManageOpen] = useState(false);
  const manageButton = useRef<HTMLButtonElement>(null);
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [timerHours, setTimerHours] = useState<string>('0');
  const [timerMinutes, setTimerMinutes] = useState<string>('0');
  const [timerSeconds, setTimerSeconds] = useState<string>('0');
  const [isRecentActivityOpen, setIsRecentActivityOpen] = useState(false);

  // Check if we should open dashboard on load
  useEffect(() => {
    const shouldOpenDashboard = new URLSearchParams(window.location.search).get('dashboard') === 'open';
    const dashboardState = sessionStorage.getItem('fitcircle_dashboard_open');
    
    if (shouldOpenDashboard || dashboardState === 'true') {
      setIsSidebarOpen(true);
      // Clear the URL parameter and session storage
      window.history.replaceState({}, '', window.location.pathname);
      sessionStorage.removeItem('fitcircle_dashboard_open');
    }
  }, []);

  // Update username when it changes in localStorage
  useEffect(() => {
    const handleStorageChange = () => {
      setUserName(localStorage.getItem('fitcircle_username') || 'User');
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);


  const workouts = getWorkoutArray();
  const getWorkoutById = (id: string) => workouts.find(w => w.id === id);
  const todaysTotals = getTodaysTotals();
  const recentActivity = getRecentActivity();
  const availableColors = getAvailableColors();
  
  // Filter workouts that should be active today
  const now = useWellnessClock();
  const today = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
  const scheduled = getPlannedExercises(today);
  const todaysWorkouts = todaysTotals.filter(w => scheduled.some(active => active.id === w.id));
  
  // Get today's routine
  const routines = getRoutineArray();
  const todayRoutines = routines.filter(routine => routine.selectedDays.includes(today));
  const todaysRoutine = todayRoutines.length ? { name: todayRoutines.map(r=>r.name).join(' · ') } : undefined;
  

  // Get current week's days with scheduled workouts
  const getWeekDays = () => {
    const today = new Date();
    const sunday = new Date(today.setDate(today.getDate() - today.getDay()));
    
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(sunday);
      date.setDate(sunday.getDate() + index);
      
      return {
        dayOfWeek: index, // 0-6
        name: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][index],
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        workouts: getPlannedExercises(index)
      };
    });
  };
  
  const weekDays = getWeekDays();

  const handleWorkoutClick = (workoutId: string) => {
    const todayTotal = todaysTotals.find(t => t.id === workoutId);

    if (todayTotal && todayTotal.progress.count >= todayTotal.progress.goal) return;

    if (!incrementWorkout(workoutId)) { toast({title:'Workout was not saved',description:'Please retry. Your recorded progress has been kept.',variant:'destructive'}); return; }
    setClickingWorkout(workoutId);
    setTimeout(() => setClickingWorkout(null), 200);
  };

  const handleWorkoutHoldIncrement = (workoutId: string) => {
    const todayTotal = todaysTotals.find(t => t.id === workoutId);

    if (todayTotal && todayTotal.progress.count >= todayTotal.progress.goal) return;

    // Increment by 1 for hold functionality
    if (!incrementWorkout(workoutId)) { toast({title:'Workout was not saved',description:'Please retry. Your recorded progress has been kept.',variant:'destructive'}); return; }
    setClickingWorkout(workoutId);
    setTimeout(() => setClickingWorkout(null), 200);
  };

  const handleUndo = (workoutId: string) => {
    if (!(todaysTotals.find(t => t.id === workoutId)?.progress.count)) return;
    if (!decrementWorkout(workoutId)) toast({title:'Undo was not saved',description:'Please retry.',variant:'destructive'});
  };

  const handleDeleteWorkout = (workoutId: string) => deleteWorkout(workoutId);

  const handleAddWorkout = (name: string, color: string, dailyGoal: number, weightLbs?: number, scheduledDays?: number[], setsGoal = 1, details: ExerciseDetails = {}) => {
    const exercise: Workout={...editingWorkout,id:editingWorkout?.id ?? crypto.randomUUID(),name,color,dailyGoal,setsGoal,weightLbs,scheduledDays,count:editingWorkout?.count??0,...details};
    const saved=saveExercise(exercise); if(saved){ if(!editingWorkout)toast({title:'Exercise saved',description:'Assign it to a routine to schedule it.'});setEditingWorkout(null); }return saved;
  };

  const handleEditWorkout = (workout: any) => {
    if (workout.routineId && workout.placementId) {
      const params=new URLSearchParams({id:workout.exerciseId ?? workout.id,routine:workout.routineId,placement:workout.placementId});
      openFormFromPage(navigate, '/routines/workouts/edit?'+params);
      return;
    }
    setEditingWorkout({...getWorkoutById(workout.exerciseId ?? workout.id)??workout});
    setWorkoutPageOpen(true);
  };

  const manageRoutine = (id?: string) => {
    setManageOpen(false);
    openFormFromPage(navigate, id ? '/routines/edit?' + new URLSearchParams({id}) : '/routines/new');
  };
  const manageSession = () => {
    if (todayRoutines.length === 1) manageRoutine(todayRoutines[0].id);
    else setManageOpen(true);
  };

  return <FormScreen>{(
    <div 
      className="container mx-auto px-4 max-w-md min-h-screen text-strong"
      style={{ backgroundColor: 'var(--page-background)' }}
    >
      {/* Header Section - Fixed */}
      <AppHeader>
        <div className="relative text-center max-w-md mx-auto px-4 h-14 flex items-center justify-center">
          {/* Hamburger Menu Icon */}
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="fc-pill fc-icon-button absolute top-1/2 -translate-y-1/2 left-4 min-h-11 min-w-11 flex items-center justify-center text-muted-foreground hover:text-strong transition-colors"
            title="Open Menu"
          >
            <Menu size={22} />
          </button>

          <h1 className="fitcircle-wordmark text-2xl font-bold text-strong">FitCircle</h1>
        </div>
      </AppHeader>

      {/* Main content; header spacing is handled by normal flow */}
      <div>
      {!isQuoteHidden && <QuoteOfTheDay compact />}

      <section className="mb-4" aria-labelledby="today-workout-heading">
        <p className="text-xs font-medium text-muted-foreground mb-1">
          {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
        </p>
        <h2 id="today-workout-heading" className="text-2xl font-bold text-strong">Today's Workout</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {todaysRoutine && <><span className="entity-name">{todaysRoutine.name}</span><span aria-hidden="true"> · </span></>}
          {todaysWorkouts.length} {todaysWorkouts.length === 1 ? 'exercise' : 'exercises'}
        </p>
      </section>

      {/* Start Workout Session Section */}
      <section className="mb-5" aria-label="Workout session">
        <div>
          <div className="flex flex-col items-center space-y-4">
            {!isWorkoutActive ? (
              <>
                <button
                  onClick={startWorkout}
                  aria-describedby="workout-session-help"
                  className="fc-pill bg-accent-text text-[hsl(var(--on-selected-action))] font-semibold py-3 px-4 flex items-center justify-center space-x-3 transition-all duration-200 w-full"
                >
                  <Play className="w-5 h-5" />
                  <span className="text-base whitespace-nowrap">Start Workout Session</span>
                </button>
                <p id="workout-session-help" className="sr-only">Start a Workout Session to track the duration of your workouts</p>
              </>
            ) : (
              <div className="w-full flex flex-col items-center space-y-4">
                <div className="bg-surface-secondary rounded-xl py-4 px-6 flex items-center justify-between w-full max-w-xs" style={{ minHeight: '56px' }}>
                  <div className="flex items-center space-x-3">
                    <div className={`w-3 h-3 rounded-full ${isWorkoutPaused ? 'bg-yellow-400' : 'bg-accent-bright animate-pulse'}`}></div>
                    <span className="text-strong type-metric text-xl">{getCurrentSessionDuration()}</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <button
                      onClick={stopWorkout}
                      className="fc-pill fc-icon-button w-10 h-10 bg-red-500 hover:bg-red-600 text-on-action flex items-center justify-center transition-colors"
                      title="Stop workout"
                    >
                      <StopCircle className="w-5 h-5" />
                    </button>
                    <button
                      onClick={isWorkoutPaused ? resumeWorkout : pauseWorkout}
                      className="fc-pill fc-icon-button w-10 h-10 bg-blue-500 hover:bg-blue-600 text-on-action flex items-center justify-center transition-colors"
                      title={isWorkoutPaused ? "Resume workout" : "Pause workout"}
                    >
                      {isWorkoutPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
                    </button>
                    <button
                      onClick={resetWorkout}
                      className="fc-pill fc-icon-button w-10 h-10 bg-control-strong hover:bg-surface-secondary text-strong flex items-center justify-center transition-colors"
                      title="Reset without saving"
                    >
                      <RotateCcw className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground text-center">Workout session in progress</p>
              </div>
            )}
          </div>
        </div>
      </section>


      {/* Workout Circles Grid */}
      <section className="mb-8">
        <div className="space-y-5 overflow-visible">
          {/* No Workouts Message */}
          {todaysWorkouts.length === 0 && (
            <div className="glass-panel bg-surface rounded-xl p-6 text-center">
              <h3 className="text-lg font-semibold text-strong mb-2">No workouts scheduled for today!</h3>
              <p className="text-supporting">Enjoy an active recovery day!</p>
            </div>
          )}

          {/* Workout Circles Grid */}
          {todaysWorkouts.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {todaysWorkouts.map((workout) => {
                const todayTotal = todaysTotals.find(t => t.id === workout.id);
                const currentCount = todayTotal?.count || 0;
                const progress = todayTotal!.progress;

                return (
                  <div key={workout.id} className="home-workout-card flex min-w-0 w-full flex-col items-center rounded-[18px] bg-surface p-3" data-testid={`home-workout-${workout.id}`}>
                    <ProgressCircle
                      ariaLabel={`Record a ${progress.mode === "sets" ? "set" : "rep"} for ${workout.name}: ${progress.count} of ${progress.goal}`}
                      cardStyle
                      unitLabel={progress.mode === "sets" ? "Sets" : progress.targetType === "duration" ? "Sec" : "Reps"}
                      displayRatio={progress.mode === "sets"}
                      count={progress.count}
                      goal={progress.goal}
                      color={workout.color}
                      size={112}
                      strokeWidth={7}
                      onClick={() => handleWorkoutClick(workout.id)}
                      onHoldIncrement={() => handleWorkoutHoldIncrement(workout.id)}
                      isAnimating={clickingWorkout === workout.id}
                    />
                    <div className="min-w-0 w-full text-center">
                      <h3 className="home-workout-name mt-2 text-sm font-semibold text-strong"><span className="entity-name">{workout.name}</span>{workout.routineNames?.length ? <span className="block text-xs font-normal text-muted-foreground">{workout.routineNames.join(' · ')} · {workout.progress.targetType === 'duration' ? 'sec' : 'reps'}</span> : workout.progress.targetType === 'duration' ? ' (sec)' : ''}</h3>
                      <p className="text-xs text-muted-foreground mt-1"><span className="type-metric">{currentCount} / {progress.repGoal}</span> {progress.targetType === "duration" ? "sec" : "reps"}{progress.mode === "reps" && <span className="block">Individual target tracking today</span>}</p>
                      {workout.weightLbs && (
                        <div className="text-xs text-muted-foreground">
                          {workout.weightLbs} lbs
                        </div>
                      )}
                    </div>
                    <div className="mt-auto flex items-center gap-1 pt-1">
                      <button
                        onClick={() => handleUndo(workout.id)}
                        className="fc-pill fc-icon-button text-muted-foreground hover:text-subtle transition-colors min-h-11 min-w-11 flex items-center justify-center"
                        aria-label={`Undo last ${progress.mode === "sets" ? "set" : "rep"} for ${workout.name}`}
                        title={progress.mode === "sets" ? "Undo last set" : "Undo last rep"}
                      >
                        <Undo2 size={18} />
                      </button>
                      <button
                        onClick={() => handleEditWorkout(workout)}
                        className="fc-pill fc-icon-button text-muted-foreground hover:text-feature-red transition-colors min-h-11 min-w-11 flex items-center justify-center"
                        aria-label={`Edit ${workout.name}`}
                      >
                        <Edit size={18} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Timer and Add Workout - Secondary tools */}
          <div className="grid grid-cols-2 gap-3">
            {/* Timer Circle */}
            <div className="home-workout-utility flex flex-col items-center space-y-2 rounded-[18px] border border-separator p-3">
              <button
                onClick={() => {
                  if (timerState.isCompleted) {
                    // Timer completed - reset and open setup modal
                    resetTimer();
                    setTimerHours('0');
                    setTimerMinutes('0');
                    setTimerSeconds('0');
                    setIsTimerOpen(true);
                  } else if (timerState.remainingTime > 0) {
                    // Timer is running - toggle pause/resume
                    timerState.isRunning ? pauseTimer() : resumeTimer();
                  } else {
                    // Timer is not running - open setup modal
                    setIsTimerOpen(true);
                  }
                }}
                className="fc-pill relative"
                title={timerState.isCompleted ? "Reset Timer" : 
                       timerState.remainingTime > 0 ? (timerState.isRunning ? "Pause Timer" : "Resume Timer") : "Open Timer"}
              >
                <div className="relative" style={{ width: '96px', height: '96px' }}>
                  {/* Progress rings - positioned behind the circle */}
                  {timerState.remainingTime > 0 && !timerState.isCompleted && (
                    <div className="absolute inset-0">
                      <svg width="96" height="96" className="transform -rotate-90">
                        {/* Background ring */}
                        <circle
                          cx="48"
                          cy="48"
                          r="44"
                          stroke="var(--bmi-track)"
                          strokeWidth="8"
                          fill="none"
                        />
                        {/* Progress ring */}
                        <circle
                          cx="48"
                          cy="48"
                          r="44"
                          stroke={timerState.isRunning ? "var(--bmi-green)" : "var(--timer-inactive)"}
                          strokeWidth="8"
                          fill="none"
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 44}`}
                          strokeDashoffset={`${2 * Math.PI * 44 * (1 - getProgress() / 100)}`}
                          className="transition-all duration-1000"
                        />
                      </svg>
                    </div>
                  )}
                  
                  {timerState.remainingTime > 0 && timerState.isCompleted && (
                    <div className="absolute inset-0">
                      <svg width="96" height="96" className="transform -rotate-90">
                        {/* Background ring */}
                        <circle
                          cx="48"
                          cy="48"
                          r="44"
                          stroke="var(--bmi-track)"
                          strokeWidth="8"
                          fill="none"
                        />
                        {/* Completed ring */}
                        <circle
                          cx="48"
                          cy="48"
                          r="44"
                          stroke="var(--bmi-green)"
                          strokeWidth="8"
                          fill="none"
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 44}`}
                          strokeDashoffset="0"
                          className="transition-all duration-1000"
                        />
                      </svg>
                    </div>
                  )}
                  
                  {/* Timer circle - positioned on top */}
                  <div className="home-utility-circle absolute top-2 left-2 w-20 h-20 rounded-full bg-surface flex items-center justify-center border-4 border-separator hover:border-control transition-colors z-10" style={{ width: '80px', height: '80px' }}>
                    {timerState.remainingTime > 0 && timerState.isCompleted ? (
                      <CheckCircle className="w-8 h-8 text-accent-text" />
                    ) : timerState.remainingTime > 0 && !timerState.isRunning ? (
                      <Play className="w-8 h-8 text-feature-blue" />
                    ) : (
                      <Timer className="w-8 h-8 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </button>
              <div className="text-center">
                <div className="text-sm text-supporting font-medium">
                  {timerState.remainingTime > 0 && !timerState.isCompleted ? formatTime(timerState.remainingTime) : 
                   timerState.isCompleted ? "Completed!" : "Timer"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {timerState.remainingTime > 0 && !timerState.isCompleted ? 
                    (timerState.isRunning ? "Running" : "Paused") :
                    timerState.isCompleted ? "Tap to reset" :
                    "Tap to start"
                  }
                </div>
              </div>
              
              {/* Timer Controls - Only show when timer is active */}
              {timerState.remainingTime > 0 && (
                <div className="flex items-center space-x-4 mt-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      // Restart timer with the original total time
                      startTimerFromSeconds(timerState.totalTime);
                    }}
                    className="fc-pill fc-icon-button text-muted-foreground hover:text-subtle transition-colors p-1"
                    title="Restart timer from beginning"
                  >
                    <RotateCcw size={14} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      resetTimer();
                      setTimerHours('0');
                      setTimerMinutes('0');
                      setTimerSeconds('0');
                    }}
                    className="fc-pill fc-icon-button text-muted-foreground hover:text-feature-red transition-colors p-1"
                    title="Stop timer"
                  >
                    <Square size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Manage today's scheduled routines */}
              <div className="home-workout-utility flex flex-col items-center space-y-2 rounded-[18px] border border-separator p-3">
                <div className="w-24 h-24 flex items-center justify-center">
                <button
                  ref={manageButton}
                  onClick={manageSession}
                  className="fc-pill home-utility-circle w-20 h-20 bg-surface flex items-center justify-center border-4 border-dashed border-separator hover:border-control transition-colors"
                  style={{ width: '80px', height: '80px' }}
                  aria-label="Manage Today’s Session"
                  title="Manage Today’s Session"
                >
                  <ListTodo className="w-8 h-8 text-muted-foreground" />
                </button>
                </div>
                <div className="text-center">
                  <div className="text-sm text-supporting font-medium">Manage</div>
                  <div className="text-xs text-muted-foreground">Today’s Session</div>
                </div>
              </div>
          </div>
        </div>
      </section>


      {/* Today's Totals Section */}
      {!isTodaysTotalsHidden && todaysTotals.some(w => w.count > 0) && (
        <section className="mb-8">
          <h2 className="text-xl font-semibold mb-4 text-center text-strong">Today's Totals</h2>
          <div className="glass-panel bg-surface rounded-xl p-4 space-y-3">
            {todaysTotals.filter(w => w.count > 0).map((workout) => (
              <div key={workout.id} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-4 h-4 rounded-full ${getColorClass(workout.color)}`}></div>
                  <span className="entity-name font-medium text-strong"><span className="entity-name">{workout.name}</span>{workout.routineNames?.length ? <span className="block text-xs font-normal text-muted-foreground">{workout.routineNames.join(' · ')} · {workout.progress.targetType === 'duration' ? 'sec' : 'reps'}</span> : workout.progress.targetType === 'duration' ? ' (sec)' : ''}</span>
                </div>
                <span className="type-metric shrink-0 text-lg font-bold text-strong">{typeof workout.count === 'number' ? workout.count : 0}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <AtAGlance now={now} journal={getJournalEntry} scheduled={todaysWorkouts.length}
        completed={todaysWorkouts.filter(({progress}) => progress.count >= progress.goal).length} />


      <Dialog open={isManageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="max-w-sm" onCloseAutoFocus={event => { event.preventDefault(); manageButton.current?.focus(); }}>
          <DialogHeader>
            <DialogTitle>Manage Today’s Session</DialogTitle>
            <DialogDescription>{todayRoutines.length ? 'Choose a routine to edit. Changes apply to its regular schedule.' : 'No routines scheduled today. Create a routine or view your routines.'}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {todayRoutines.length ? todayRoutines.map(routine => <Button key={routine.id} variant="outline" className="w-full min-h-11 h-auto whitespace-normal justify-between text-left" onClick={() => manageRoutine(routine.id)}>{routine.name}<ChevronRight className="ml-2 h-4 w-4 shrink-0"/></Button>) : <>
              <Button variant="outline" className="w-full" onClick={() => manageRoutine()}>Create New Routine</Button>
              <Button variant="outline" className="w-full" onClick={() => { setManageOpen(false); navigate('/routines'); }}>View Routines</Button>
            </>}
          </div>
          <DialogFooter><Button variant="ghost" onClick={() => setManageOpen(false)}>Cancel</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <WorkoutEditor formId="workout"
        isOpen={isWorkoutPageOpen}
        onClose={() => {
          setWorkoutPageOpen(false);
          setEditingWorkout(null);
        }}
        onSave={handleAddWorkout}
        onDelete={handleDeleteWorkout}
        availableColors={availableColors}
        editingWorkout={editingWorkout}
      />

      {/* Sidebar Dashboard */}
      <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
        <SheetContent side="left" onOpenAutoFocus={focusDashboardOnOpen} onCloseAutoFocus={returnDashboardFocus} className="w-80 bg-canvas border-separator outline-none">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation Menu</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col h-full">
            {/* Local training overview; use the existing completed-day statistic. */}
            <DashboardMenu open={isSidebarOpen} returnTo="/" onNavigate={() => setIsSidebarOpen(false)} />

            <div className="p-4 border-t border-separator">
              <VersionLabel onActivate={() => setIsSidebarOpen(false)} />
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Timer Dialog */}
      <Dialog open={isTimerOpen} onOpenChange={setIsTimerOpen}>
        <DialogContent staticBody fixedFooter className="timer-dialog bg-canvas text-strong border-separator max-w-sm rounded-2xl p-4 gap-4">
          <DialogHeader className="text-left sm:text-left pl-0 pr-10">
            <DialogTitle className="text-2xl font-bold">Timer</DialogTitle>
            <DialogDescription className="sr-only">Choose hours, minutes and seconds, then start your timer.</DialogDescription>
          </DialogHeader>
          <div className="timer-picker">
            <div className="timer-picker-selection" aria-hidden="true" />
            <TimerWheel label="Hours" unit="hours" max={23} value={Number(timerHours)} onChange={value => setTimerHours(String(value))} />
            <TimerWheel label="Minutes" unit="min" max={59} value={Number(timerMinutes)} onChange={value => setTimerMinutes(String(value))} />
            <TimerWheel label="Seconds" unit="sec" max={59} value={Number(timerSeconds)} onChange={value => setTimerSeconds(String(value))} />
          </div>
          <DialogFooter className="flex-row justify-between sm:justify-between sm:space-x-0">
            <Button onClick={() => setIsTimerOpen(false)} className="w-16 h-16 bg-surface text-supporting hover:bg-surface-secondary p-0">Cancel</Button>
            <Button
              disabled={Number(timerHours) * 3600 + Number(timerMinutes) * 60 + Number(timerSeconds) === 0}
              onClick={() => {
                const totalSeconds = Number(timerHours) * 3600 + Number(timerMinutes) * 60 + Number(timerSeconds);
                if (totalSeconds > 0) { startTimerFromSeconds(totalSeconds); setIsTimerOpen(false); }
              }}
              className="w-16 h-16 bg-accent-bright/15 text-accent-text hover:bg-accent-bright/25 disabled:opacity-40 p-0"
            >Start</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>

    </div>
  )}</FormScreen>;
}
