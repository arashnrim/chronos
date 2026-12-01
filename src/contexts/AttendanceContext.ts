import type { ActiveTab } from "@utils/ui";
import type { CalendarData, LoadState } from "@hooks/useAttendanceData";
import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from "react";

type AttendanceContextValue = {
  state: LoadState;
  data?: CalendarData;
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
