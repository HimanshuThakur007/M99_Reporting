import StoreTargetManagement from "../components/StoreTargetManagement";
import { useStoreTargets } from "../hooks/useStoreTargets";

export default function StoreTargetPage() {
  const storeTargetState = useStoreTargets(true);
  return (
    <div className="font-sans w-full max-w-none flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn">
      <StoreTargetManagement storeTargetState={storeTargetState} />
    </div>
  );
}
