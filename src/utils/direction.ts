export function getDirectionHint(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  targetIsJeju = false
): string {
  if (targetIsJeju) {
    return '맨 아래쪽 바다에 있는 제주도 박스 안을 찾아보세요!';
  }
  const dx = toX - fromX;
  const dy = toY - fromY;
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);

  if (angle >= -22.5 && angle < 22.5) return '오른쪽(동쪽)으로 조금 더 가보세요!';
  if (angle >= 22.5 && angle < 67.5) return '오른쪽 아래(남동쪽) 방향에 있어요!';
  if (angle >= 67.5 && angle < 112.5) return '아래쪽(남쪽)으로 조금 더 내려가 보세요!';
  if (angle >= 112.5 && angle < 157.5) return '왼쪽 아래(남서쪽) 방향에 있어요!';
  if (angle >= 157.5 || angle < -157.5) return '왼쪽(서쪽)으로 조금 더 가보세요!';
  if (angle >= -157.5 && angle < -112.5) return '왼쪽 위(북서쪽) 방향에 있어요!';
  if (angle >= -112.5 && angle < -67.5) return '위쪽(북쪽)으로 조금 더 올라가 보세요!';
  return '오른쪽 위(북동쪽) 방향에 있어요!';
}
