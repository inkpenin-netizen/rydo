import 'package:flutter/material.dart';

class AccountHeader extends StatelessWidget {
  const AccountHeader({super.key, this.settings = false});
  final bool settings;
  @override
  Widget build(BuildContext context) => CustomPaint(
    painter: const _HeaderWaves(),
    child: settings
        ? const Align(
            alignment: Alignment(.85, -.15),
            child: Icon(Icons.settings, size: 84, color: Color(0x889FF7F5)),
          )
        : const SizedBox.expand(),
  );
}

class _HeaderWaves extends CustomPainter {
  const _HeaderWaves();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0xFF00A6B3), Color(0xFF29C9CD), Color(0xFF009DAA)],
        ).createShader(Offset.zero & size),
    );
    for (var i = 0; i < 3; i++) {
      final y = size.height * .64 + i * 9;
      canvas.drawPath(
        Path()
          ..moveTo(0, y)
          ..cubicTo(
            size.width * .23,
            y - 70,
            size.width * .49,
            y + 65,
            size.width * .72,
            y - 8,
          )
          ..quadraticBezierTo(size.width * .91, y - 65, size.width, y - 30)
          ..lineTo(size.width, size.height)
          ..lineTo(0, size.height)
          ..close(),
        Paint()
          ..color = [
            const Color(0x775AE3E6),
            const Color(0xFFB8F3F8),
            const Color(0xFFF0FAFD),
          ][i],
      );
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
