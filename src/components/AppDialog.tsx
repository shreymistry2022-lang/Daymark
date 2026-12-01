// src/components/AppDialog.tsx
import React, { useEffect, useState } from 'react';
import {
  Alert,
  AlertButton,
  AlertOptions,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { radii, spacing } from '../theme/tokens';

interface DialogPayload {
  title: string;
  message?: string;
  buttons: AlertButton[];
  cancelable: boolean;
}

type DialogListener = (payload: DialogPayload) => void;
let activeListener: DialogListener | null = null;

export const AppAlert = {
  alert: (
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AlertOptions
  ) => {
    const resolvedButtons: AlertButton[] =
      buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }];
    const payload: DialogPayload = {
      title,
      message,
      buttons: resolvedButtons,
      cancelable: options?.cancelable ?? true,
    };
    if (activeListener) {
      activeListener(payload);
    } else {
      Alert.alert(title, message, buttons, options);
    }
  },
};

export const AppDialogHost = () => {
  const { colors } = useTheme();
  const [dialog, setDialog] = useState<DialogPayload | null>(null);

  useEffect(() => {
    const listener: DialogListener = payload => {
      setDialog(payload);
    };
    activeListener = listener;
    return () => {
      if (activeListener === listener) {
        activeListener = null;
      }
    };
  }, []);

  if (!dialog) return null;

  const hasDestructive = dialog.buttons.some(btn => btn.style === 'destructive');
  const iconName: keyof typeof Ionicons.glyphMap = hasDestructive
    ? 'trash-outline'
    : 'sparkles-outline';
  const iconColor = hasDestructive ? colors.error : colors.accent;

  const handleDismiss = () => {
    if (!dialog.cancelable) return;
    const cancelBtn = dialog.buttons.find(b => b.style === 'cancel');
    setDialog(null);
    cancelBtn?.onPress?.();
  };

  const handlePressButton = (btn: AlertButton) => {
    setDialog(null);
    btn.onPress?.();
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <TouchableWithoutFeedback onPress={handleDismiss}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.headerRow}>
                <View style={[styles.iconSquircle, { backgroundColor: `${iconColor}1E` }]}>
                  <Ionicons name={iconName} size={20} color={iconColor} />
                </View>
                <Text style={[styles.title, { color: colors.primaryText }]}>
                  {dialog.title}
                </Text>
              </View>

              {dialog.message ? (
                <Text style={[styles.message, { color: colors.secondaryText }]}>
                  {dialog.message}
                </Text>
              ) : null}

              <View style={[styles.actionsRow, dialog.buttons.length > 2 && styles.actionsCol]}>
                {dialog.buttons.map((btn, idx) => {
                  const isCancel = btn.style === 'cancel';
                  const isDestructive = btn.style === 'destructive';
                  const bgColor = isCancel
                    ? colors.secondaryBackground
                    : isDestructive
                      ? colors.error
                      : colors.accent;
                  const textColor = isCancel ? colors.primaryText : '#FFFFFF';
                  return (
                    <TouchableOpacity
                      key={`${btn.text ?? 'btn'}_${idx}`}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      onPress={() => handlePressButton(btn)}
                      style={[
                        styles.btn,
                        dialog.buttons.length <= 2 ? { flex: 1 } : { width: '100%' },
                        {
                          backgroundColor: bgColor,
                          borderColor: isCancel ? colors.border : 'transparent',
                          borderWidth: isCancel ? 1 : 0,
                        },
                      ]}
                    >
                      <Text style={[styles.btnText, { color: textColor }]} numberOfLines={1}>
                        {btn.text || 'OK'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: radii.xl,
    borderWidth: 1,
    padding: spacing.lg,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconSquircle: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  actionsCol: {
    flexDirection: 'column',
  },
  btn: {
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
