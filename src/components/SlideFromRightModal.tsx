import React, { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  PanResponder,
  StyleSheet,
  View,
} from 'react-native';

interface SlideFromRightModalProps {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function SlideFromRightModal({ visible, onClose, children }: SlideFromRightModalProps) {
  const screenWidth = Dimensions.get('window').width || 400;
  const [rendered, setRendered] = useState(visible);
  const [translateX] = useState(() => new Animated.Value(visible ? 0 : screenWidth));
  const [backdropOpacity] = useState(() => new Animated.Value(visible ? 1 : 0));

  if (visible && !rendered) {
    setRendered(true);
  }

  useEffect(() => {
    if (visible) {
      translateX.setValue(screenWidth);
      backdropOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: screenWidth,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [visible, rendered, screenWidth, translateX, backdropOpacity]);

  const handleAnimatedClose = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: screenWidth,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setRendered(false);
      onClose();
    });
  }, [onClose, screenWidth, translateX, backdropOpacity]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (evt, gestureState) => {
          const startX = evt.nativeEvent.pageX - gestureState.dx;
          return (
            startX < 36 &&
            gestureState.dx > 12 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.4
          );
        },
        onPanResponderMove: (_, gestureState) => {
          const clamped = Math.max(0, Math.min(screenWidth, gestureState.dx));
          translateX.setValue(clamped);
          backdropOpacity.setValue(1 - clamped / screenWidth);
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dx > screenWidth * 0.28 || gestureState.vx > 0.65) {
            handleAnimatedClose();
          } else {
            Animated.parallel([
              Animated.spring(translateX, {
                toValue: 0,
                useNativeDriver: true,
                tension: 90,
                friction: 14,
              }),
              Animated.timing(backdropOpacity, {
                toValue: 1,
                duration: 150,
                useNativeDriver: true,
              }),
            ]).start();
          }
        },
      }),
    [screenWidth, translateX, backdropOpacity, handleAnimatedClose]
  );

  if (!rendered) return null;

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleAnimatedClose}
    >
      <View style={styles.root}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.backdrop,
            {
              opacity: backdropOpacity.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 0.45],
              }),
            },
          ]}
        />
        <Animated.View
          style={[styles.sheet, { transform: [{ translateX }] }]}
          {...panResponder.panHandlers}
        >
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
  },
  sheet: {
    flex: 1,
  },
});
