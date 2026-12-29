import { useEffect } from "react";
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  Pause,
  Play,
  RotateCcw,
  User,
} from "lucide-react";
import {
  companies,
  effectivePhase,
  phaseNames,
  ranks,
  stages,
  useCurrentOrder,
  useOrderStore,
  type CompanyKey,
} from "@/entities/order";
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
export function Header() {
  return (
    <header className="app-header">
      <div className="wrap flex items-center gap-3">
        <a className="brand" href="#orders" aria-label="Снабро – все заявки">
          <svg width="30" height="36" viewBox="0 0 36 36" aria-hidden="true">
            <path
              fill="currentColor"
              d="M1 10 18 1l17 9-17 9zM1 14l15 8v13L1 27zM20 22l15-8v6l-15 8zM20 31l15-8v4l-15 8z"
            />
          </svg>
          Снабро
        </a>
        <span className="header-subtitle">Кабинет покупателя</span>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="user-menu ml-auto shadow-none"
            >
              <User aria-hidden="true" />
              <span>Alex</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Alex</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a href="#company">Реквизиты компании</a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href="#documents">Счета</a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
export function PageTop({ detail }: { detail: boolean }) {
  const s = useOrderStore(),
    o = useCurrentOrder();
  const index = stages.indexOf(effectivePhase(o) as (typeof stages)[number]);
  useEffect(() => {
    if (!s.running) return;
    const timeout = setTimeout(
      () => {
        useOrderStore.getState().tick();
      },
      o.phase === "search"
        ? 1200
        : ["review", "approved"].includes(o.phase)
          ? 9000
          : 3000,
    );
    return () => {
      clearTimeout(timeout);
    };
  }, [s.running, s.company, o.phase, o.count]);
  return (
    <div className="page-top">
      <div>
        {detail ? (
          <nav className="breadcrumb" aria-label="Навигация">
            <a href="#orders">
              <ChevronLeft size={16} />
              Все заявки
            </a>
            <span>/</span>
            <span>№ 853933</span>
          </nav>
        ) : (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="company-select">
                {companies[s.company].name}
                <ChevronDown size={16} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {(Object.keys(companies) as CompanyKey[]).map((key) => (
                <DropdownMenuItem
                  key={key}
                  onSelect={() => {
                    s.switchCompany(key);
                  }}
                >
                  {companies[key].name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <div className="scenario-controls">
        <div
          className="flex gap-1"
          role="group"
          aria-label="Управление этапами демонстрации"
        >
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Предыдущий этап"
            title="Предыдущий этап"
            disabled={index <= 0}
            onClick={() => {
              s.setStage(stages[index - 1]);
            }}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Следующий этап"
            title="Следующий этап"
            disabled={index >= stages.length - 1 || o.phase === "cancelled"}
            onClick={() => {
              s.setStage(stages[index + 1]);
            }}
          >
            <ChevronRight />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={s.running ? "Пауза" : "Воспроизвести"}
            title={s.running ? "Пауза" : "Воспроизвести"}
            disabled={["cancelled", "completed"].includes(o.phase)}
            onClick={() => {
              s.setRunning(!s.running);
            }}
          >
            {s.running ? <Pause /> : <Play />}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Сброс"
            title="Сброс"
            onClick={() => {
              s.restart();
              location.hash = "orders";
            }}
          >
            <RotateCcw />
          </Button>
        </div>
        <span className="scenario-state">{phaseNames[o.phase]}</span>
      </div>
    </div>
  );
}
export function Sidebar({ route }: { route: string }) {
  const key = useOrderStore((s) => s.company),
    o = useCurrentOrder(),
    company = companies[key];
  const active = !["empty", "completed", "cancelled"].includes(o.phase);
  const links = [
    ["orders", "Все заявки", o.phase !== "empty" ? 1 : 0],
    ["orders/work", "В работе", active && o.phase !== "review" ? 1 : 0],
    [
      "orders/approval",
      "Требуют решения",
      ["review", "approved"].includes(o.phase) ? 1 : 0,
    ],
    ["orders/completed", "Завершены", o.phase === "completed" ? 1 : 0],
    ["orders/cancelled", "Отменены", o.phase === "cancelled" ? 1 : 0],
  ] as const;
  return (
    <aside className="cabinet-sidebar">
      <div className="account-card">
        <img
          src={`${import.meta.env.BASE_URL}images/${company.image}`}
          alt=""
          width="64"
          height="64"
        />
        <strong>{company.name}</strong>
      </div>
      <nav className="cabinet-nav" aria-label="Разделы кабинета">
        <div className="nav-heading">
          <ClipboardList size={18} />
          Мои заявки
        </div>
        {links.map(([href, label, count]) => (
          <a
            key={href}
            href={`#${href}`}
            aria-current={route === href ? "page" : undefined}
            className="nav-subitem"
          >
            <span>{label}</span>
            <span>{count}</span>
          </a>
        ))}
        <a
          href="#documents"
          aria-current={route === "documents" ? "page" : undefined}
        >
          <FileText size={18} />
          Счета
        </a>
        <a
          href="#company"
          aria-current={route === "company" ? "page" : undefined}
        >
          <Building2 size={18} />
          Реквизиты компании
        </a>
      </nav>
    </aside>
  );
}
export function Lifecycle({ vertical = false }: { vertical?: boolean }) {
  const o = useCurrentOrder();
  const current = ranks[effectivePhase(o)];
  const labels = vertical
    ? [
        "Заявка получена",
        "Подбор товаров",
        "Подтверждение цен у поставщиков",
        "Ждёт согласования",
        "Ждёт оплаты",
        "Выполняется",
        "Завершена",
      ]
    : [
        "Получена",
        "Подбор",
        "Проверка цен",
        "Согласование",
        "Оплата",
        "Выполняется",
        "Завершена",
      ];
  return (
    <ol
      className={vertical ? "status-history" : "request-track"}
      aria-label="Этапы заявки"
    >
      {(vertical && o.phase === "cancelled"
        ? [...labels.slice(0, current), "Заявка отменена"]
        : labels
      ).map((label, i) => (
        <li
          key={label}
          className={
            i < current || o.phase === "completed"
              ? "done"
              : o.phase === "cancelled"
                ? "cancelled-step"
                : i === current
                  ? "now"
                  : ""
          }
          aria-current={
            i === current && o.phase !== "cancelled" ? "step" : undefined
          }
        >
          <b aria-hidden="true">
            {i < current || o.phase === "completed"
              ? "✓"
              : o.phase === "cancelled"
                ? "×"
                : ""}
          </b>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}
