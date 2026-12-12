import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../app_palette.dart';
import '../captain_locale.dart';

/// Shared loading indicator for screens and compact button constraints.
class BikeLoader extends StatefulWidget {
  const BikeLoader({
    super.key,
    this.color,
    this.size = 72,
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
    duration: const Duration(milliseconds: 1000),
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
    final pen = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    // The moving road and rotating spokes convey travel without shifting layout.
    canvas.save();
    canvas.clipRect(const Rect.fromLTWH(5, 60, 90, 10));
    for (var i = 0; i < 6; i++) {
      final x = i * 24.0 - motion.value * 24;
      canvas.drawLine(Offset(x, 65), Offset(x + 12, 65), pen);
    }
    canvas.restore();
    canvas.translate(0, math.sin(motion.value * math.pi * 2) * 1.3);
    for (final x in [23.0, 77.0]) {
      final hub = Offset(x, 46);
      canvas.drawCircle(hub, 12, pen);
      final angle = motion.value * math.pi * 2;
      final spoke = Offset(math.cos(angle) * 8, math.sin(angle) * 8);
      canvas.drawLine(hub - spoke, hub + spoke, pen..strokeWidth = 2);
      pen.strokeWidth = 3.8;
    }
    final frame = Path()
      ..moveTo(23, 46)
      ..lineTo(36, 29)
      ..lineTo(57, 45)
      ..lineTo(23, 46)
      ..moveTo(57, 45)
      ..lineTo(68, 28)
      ..lineTo(77, 46)
      ..moveTo(68, 28)
      ..lineTo(64, 21)
      ..lineTo(57, 21)
      ..moveTo(31, 27)
      ..lineTo(44, 27);
    canvas.drawPath(frame, pen);
    // Helmet, rider, and rear delivery box.
    canvas.drawCircle(const Offset(51, 10), 6, pen);
    canvas.drawPath(
      Path()
        ..moveTo(48, 19)
        ..lineTo(43, 29)
        ..lineTo(53, 36)
        ..lineTo(48, 46)
        ..moveTo(48, 19)
        ..lineTo(57, 27)
        ..lineTo(66, 27),
      pen,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(17, 16, 16, 13),
        const Radius.circular(2),
      ),
      pen,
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
                elevation: 3,
                color: Theme.of(context).colorScheme.surface,
                borderRadius: BorderRadius.circular(20),
                child: Padding(
                  padding: const EdgeInsets.all(10),
                  child: BikeLoader(size: 48, color: widget.color),
                ),
              ),
            ),
          ),
        ),
    ],
  );
}
