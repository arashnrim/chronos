import type { CalendarData, LoadState } from "@app-types/data";
import type { ActiveTab } from "@utils/ui";
import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from "react";

type AttendanceContextValue = {
  state: LoadState;
  // Kept while another month loads, so it can lack events for the shown dates.
  data: CalendarData | null;
  activeTab: ActiveTab;
  setActiveTab: Dispatch<SetStateAction<ActiveTab>>;
};

const AttendanceContext = createContext<AttendanceContextValue | null>(null);

export const useAttendanceContext = () => {
  const context = useContext(AttendanceContext);
  if (!context) {
    throw new Error(
      "useAttendanceContext must be used within AttendanceContext.Provider",
    );
  }
  return context;
};

export default AttendanceContext;
