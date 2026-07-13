import { useRef, forwardRef, useImperativeHandle, useCallback } from "react";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import { Share2, Pencil, Trash2 } from "lucide-react-native";
import { useTheme } from "@/contexts/ThemeContext";
import { View, Text, TouchableOpacity } from "react-native";
import { type Routine } from "@/store/routine";

function MenuItem({
  Icon,
  label,
  onPress,
  destructive,
}: {
  Icon: React.ComponentType<{
    size: number;
    color: string;
    strokeWidth: number;
  }>;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const { colors } = useTheme();
  const color = destructive ? colors.danger : colors.textPrimary;
  return (
    <TouchableOpacity
      style={menuItemStyle}
      onPress={onPress}
      activeOpacity={0.6}
    >
      <Icon size={20} color={color} strokeWidth={1.8} />
      <Text style={[menuLabelStyle, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const menuItemStyle = {
  flexDirection: "row" as const,
  alignItems: "center" as const,
  paddingHorizontal: 24,
  paddingVertical: 17,
  gap: 16,
};
const menuLabelStyle = { fontSize: 16, fontWeight: "500" as const };

export interface MenuSheetRef {
  open: () => void;
  close: () => void;
}

export const RoutineMenuSheet = forwardRef<
  MenuSheetRef,
  {
    routine: Routine | null;
    onShare: () => void;
    onEdit: () => void;
    onDelete: () => void;
  }
>(({ routine, onShare, onEdit, onDelete }, ref) => {
  const { colors } = useTheme();
  const sheetRef = useRef<BottomSheetModal>(null);

  useImperativeHandle(ref, () => ({
    open: () => sheetRef.current?.present(),
    close: () => sheetRef.current?.dismiss(),
  }));

  const act = (fn: () => void) => {
    sheetRef.current?.dismiss();
    setTimeout(fn, 150);
  };

  const renderBackdrop = useCallback(
    (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
      />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={["35%"]}
      backdropComponent={renderBackdrop}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: colors.surface }}
      handleIndicatorStyle={{ backgroundColor: colors.border, width: 36 }}
    >
      <BottomSheetView style={{ paddingBottom: 20 }}>
        <Text
          style={{
            fontSize: 16,
            fontWeight: "700",
            color: colors.textPrimary,
            textAlign: "center",
            paddingHorizontal: 20,
            paddingTop: 2,
            paddingBottom: 16,
          }}
          numberOfLines={1}
        >
          {routine?.name ?? ""}
        </Text>

        <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />

        <MenuItem
          Icon={Share2}
          label="Share Routine"
          onPress={() => act(onShare)}
        />
        <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />

        <MenuItem
          Icon={Pencil}
          label="Edit Routine"
          onPress={() => act(onEdit)}
        />
        <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />

        <MenuItem
          Icon={Trash2}
          label="Delete Routine"
          onPress={() => act(onDelete)}
          destructive
        />
      </BottomSheetView>
    </BottomSheetModal>
  );
});
RoutineMenuSheet.displayName = "RoutineMenuSheet";

export default RoutineMenuSheet;
