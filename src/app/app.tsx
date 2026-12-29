import {
  Component,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { OrdersPage } from "@/pages/orders";
import { OrderPage } from "@/pages/order";
import { Header, PageTop } from "@/widgets/layout";
import { phaseNames, useCurrentOrder } from "@/entities/order";
import { Button } from "@/shared/ui/button";
const subscribe = (callback: () => void) => {
  window.addEventListener("hashchange", callback);
  return () => {
    window.removeEventListener("hashchange", callback);
  };
};
const getRoute = () => location.hash.slice(1) || "orders";
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="empty-state">
        <h1>Не удалось открыть кабинет</h1>
        <p>Обновите страницу, чтобы повторить попытку.</p>
        <Button
          onClick={() => {
            location.reload();
          }}
        >
          Обновить
        </Button>
      </div>
    ) : (
      this.props.children
    );
  }
}
export function App() {
  const route = useSyncExternalStore(subscribe, getRoute),
    detail = route === "order/853933",
    screen = useRef<HTMLDivElement>(null),
    o = useCurrentOrder();
  useEffect(() => {
    document.title = `${detail ? "Заявка № 853933" : route === "documents" ? "Счета" : route === "company" ? "Реквизиты компании" : "Мои заявки"} – Снабро`;
    screen.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [route, detail]);
  return (
    <>
      <a
        className="skip-link"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          screen.current?.focus();
        }}
      >
        К содержимому
      </a>
      <Header />
      <main className="wrap">
        <PageTop detail={detail} />
        <div id="content" ref={screen} tabIndex={-1}>
          {detail ? <OrderPage /> : <OrdersPage route={route} />}
        </div>
      </main>
      <div role="status" className="sr-only">
        {phaseNames[o.phase]}. Подобрано {o.count} из 10 позиций.
      </div>
    </>
  );
}
