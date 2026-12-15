import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../app_palette.dart';
import '../captain_locale.dart';

/// Shared loading indicator for screens and compact button constraints.
class BikeLoader extends StatefulWidget {
  const BikeLoader({
    super.key,
    this.color,
    this.size = 96,
    this.semanticsLabel = 'Loading...',
  });

  final Color? color;
  final double size;
  final String semanticsLabel;

  @override
  State<BikeLoader> createState() => _BikeLoaderState();
}

class _BikeLoaderState extends State<BikeLoader>
    with SingleTickerProviderStateMixin {
  late final AnimationController _motion = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1400),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context) || !TickerMode.of(context)) {
      _motion.stop();
    } else {
      _motion.repeat();
    }
  }

  @override
  void dispose() {
    _motion.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Semantics(
    label: context.tr(widget.semanticsLabel),
    liveRegion: true,
    child: Center(
      widthFactor: 1,
      heightFactor: 1,
      child: SizedBox(
        width: widget.size,
        height: widget.size * .7,
        child: RepaintBoundary(
          child: CustomPaint(
            painter: _BikePainter(_motion, widget.color ?? AppPalette.cyan),
          ),
        ),
      ),
    ),
  );
}

class _BikePainter extends CustomPainter {
  _BikePainter(this.motion, this.color) : super(repaint: motion);

  final Animation<double> motion;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 100, size.height / 70);
    final compact = size.width < 36 || size.height < 25;
    final phase = motion.value * math.pi * 2;
    final ink = color.computeLuminance() > .8 ? color : const Color(0xFF143450);
    final fill = Paint()..color = color;
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    if (compact) {
      line
        ..strokeWidth = 8
        ..color = color.withValues(alpha: .18);
      canvas.drawCircle(const Offset(50, 35), 24, line);
      line.color = color;
      canvas.drawArc(
        const Rect.fromLTWH(26, 11, 48, 48),
        phase - math.pi / 2,
        math.pi * 1.4,
        false,
        line,
      );
      canvas.restore();
      return;
    }

    // Soft backdrop and a road that loops without moving the layout.
    fill.color = color.withValues(alpha: .07);
    canvas.drawOval(const Rect.fromLTWH(13, 4, 76, 57), fill);
    fill.color = ink.withValues(alpha: .08);
    canvas.drawOval(const Rect.fromLTWH(18, 57, 66, 5), fill);
    canvas.save();
    canvas.clipRect(const Rect.fromLTWH(10, 63, 80, 5));
    line
      ..strokeWidth = 1.8
      ..color = color.withValues(alpha: .32);
    for (var i = 0; i < 6; i++) {
      final x = i * 23.0 - motion.value * 23;
      canvas.drawLine(Offset(x, 65), Offset(x + 11, 65), line);
    }
    canvas.restore();
    line
      ..strokeWidth = 2
      ..color = color.withValues(alpha: .35);
    for (var i = 0; i < 3; i++) {
      final x = 7 - motion.value * 4;
      canvas.drawLine(
        Offset(x + i * 2, 29 + i * 7),
        Offset(x + 9 + i * 2, 29 + i * 7),
        line,
      );
    }

    canvas.translate(0, math.sin(phase) * .65);
    // Tires and rotating wheel highlights.
    for (final x in [29.0, 76.0]) {
      fill.color = ink;
      canvas.drawCircle(Offset(x, 50), 9, fill);
      fill.color = Color.lerp(color, Colors.white, .82)!;
      canvas.drawCircle(Offset(x, 50), 5.3, fill);
      line
        ..color = color
        ..strokeWidth = 1.8;
      final spoke = Offset(math.cos(phase) * 3.5, math.sin(phase) * 3.5);
      canvas.drawLine(Offset(x, 50) - spoke, Offset(x, 50) + spoke, line);
    }
    // Rounded scooter body, footboard and front fairing.
    fill.shader = LinearGradient(
      colors: [color, Color.lerp(color, const Color(0xFF007CF5), .6)!],
    ).createShader(const Rect.fromLTWH(18, 30, 67, 21));
    canvas.drawPath(
      Path()
        ..moveTo(18, 43)
        ..quadraticBezierTo(19, 33, 31, 33)
        ..lineTo(43, 34)
        ..quadraticBezierTo(49, 35, 48, 44)
        ..lineTo(61, 44)
        ..lineTo(68, 29)
        ..lineTo(74, 30)
        ..lineTo(82, 44)
        ..quadraticBezierTo(84, 47, 80, 47)
        ..lineTo(67, 47)
        ..lineTo(63, 51)
        ..lineTo(44, 51)
        ..quadraticBezierTo(41, 40, 29, 40)
        ..quadraticBezierTo(23, 40, 18, 45)
        ..close(),
      fill,
    );
    fill.shader = null;
    line
      ..color = ink
      ..strokeWidth = 3.5;
    canvas.drawLine(const Offset(31, 32), const Offset(47, 32), line);
    canvas.drawLine(const Offset(69, 30), const Offset(66, 23), line);
    canvas.drawLine(const Offset(65, 23), const Offset(71, 23), line);
    line
      ..color = Colors.white.withValues(alpha: .8)
      ..strokeWidth = 2;
    canvas.drawLine(const Offset(68, 43), const Offset(72, 35), line);
    // Delivery box with a contrasting parcel seam.
    fill.color = Color.lerp(color, Colors.white, .18)!;
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(17, 17, 19, 15),
        const Radius.circular(3),
      ),
      fill,
    );
    line
      ..color = Colors.white.withValues(alpha: .9)
      ..strokeWidth = 2;
    canvas.drawLine(const Offset(26.5, 18), const Offset(26.5, 23), line);
    canvas.drawLine(const Offset(23, 27), const Offset(30, 27), line);
    // Rider silhouette, helmet and visor.
    line
      ..color = ink
      ..strokeWidth = 5;
    canvas.drawPath(
      Path()
        ..moveTo(48, 22)
        ..lineTo(44, 31)
        ..lineTo(55, 36)
        ..lineTo(53, 43)
        ..lineTo(58, 44),
      line,
    );
    line
      ..color = color
      ..strokeWidth = 7;
    canvas.drawLine(const Offset(49, 20), const Offset(45, 28), line);
    line
      ..color = ink
      ..strokeWidth = 3;
    canvas.drawPath(
      Path()
        ..moveTo(50, 22)
        ..lineTo(58, 27)
        ..lineTo(66, 26),
      line,
    );
    fill.color = ink;
    canvas.drawCircle(const Offset(53, 12), 6.5, fill);
    fill.color = Color.lerp(color, Colors.white, .55)!;
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(53, 10, 7, 3.5),
        const Radius.circular(1.5),
      ),
      fill,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_BikePainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.motion != motion;
}

/// Keeps native pull-to-refresh gestures with the app's shared bike artwork.
class BikeRefreshIndicator extends StatefulWidget {
  const BikeRefreshIndicator({
    super.key,
    required this.child,
    required this.onRefresh,
    this.color,
  });

  final Widget child;
  final RefreshCallback onRefresh;
  final Color? color;

  @override
  State<BikeRefreshIndicator> createState() => _BikeRefreshIndicatorState();
}

class _BikeRefreshIndicatorState extends State<BikeRefreshIndicator> {
  RefreshIndicatorStatus? _status;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      RefreshIndicator.noSpinner(
        onRefresh: widget.onRefresh,
        onStatusChange: (status) {
          if (mounted) setState(() => _status = status);
        },
        child: widget.child,
      ),
      if (_status != null &&
          _status != RefreshIndicatorStatus.done &&
          _status != RefreshIndicatorStatus.canceled)
        Positioned(
          top: 12,
          left: 0,
          right: 0,
          child: IgnorePointer(
            child: Center(
              child: Material(
                elevation: 8,
                shadowColor: AppPalette.cyan.withValues(alpha: .15),
                color: Theme.of(context).colorScheme.surface,
                borderRadius: BorderRadius.circular(24),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 18,
                    vertical: 10,
                  ),
                  child: BikeLoader(size: 76, color: widget.color),
                ),
              ),
            ),
          ),
        ),
    ],
  );
}
