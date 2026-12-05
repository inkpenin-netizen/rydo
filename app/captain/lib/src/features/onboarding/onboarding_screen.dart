import 'package:flutter/material.dart';
import '../../core/app_palette.dart';
import '../login/login_screen.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});
  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _controller = PageController();
  int _page = 0;
  static const _pages = [
    _Slide(
      'delivery',
      'Deliver Medicines\nSafely ',
      '& On Time',
      'Pick up from medical stores\nand deliver to customers.',
    ),
    _Slide(
      'pickup',
      'Receive & Pick Up\n',
      'Orders Easily',
      'Get assigned orders from nearby\nmedical stores and pick up\nsealed packages.',
    ),
    _Slide(
      'navigation',
      'Navigate & Deliver\n',
      'Hassle-Free',
      'Get real-time route guidance,\ntrack your delivery and\ncomplete it with OTP.',
    ),
    _Slide(
      'earnings',
      'Earn, Track ',
      '& Grow',
      'Track your earnings, view\ndelivery history and unlock\nperformance rewards.',
    ),
  ];

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _login() => Navigator.of(context).pushReplacement(
    MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
  );

  void _next() {
    if (_page == _pages.length - 1) {
      _login();
    } else {
      _controller.nextPage(
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeInOut,
      );
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xFFF4FDFE),
    body: SafeArea(
      child: Center(
        child: FittedBox(
          fit: BoxFit.contain,
          child: SizedBox(
            width: 391,
            height: 778,
            child: Stack(
              children: [
                const Positioned.fill(child: CustomPaint(painter: _Waves())),
                Positioned(
                  right: 8,
                  top: 0,
                  child: TextButton(
                    onPressed: _login,
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          'Skip',
                          style: TextStyle(
                            color: AppPalette.navy,
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        Icon(
                          Icons.chevron_right,
                          color: AppPalette.navy,
                          size: 22,
                        ),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  top: 44,
                  left: 32,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(25),
                      boxShadow: [
                        BoxShadow(
                          color: AppPalette.cyan.withValues(alpha: .14),
                          blurRadius: 5,
                        ),
                      ],
                    ),
                    child: const Row(
                      children: [
                        CircleAvatar(
                          radius: 11,
                          backgroundColor: AppPalette.cyan,
                          child: Icon(Icons.add, size: 23, color: Colors.white),
                        ),
                        SizedBox(width: 7),
                        Text.rich(
                          TextSpan(
                            children: [
                              TextSpan(
                                text: 'Medi',
                                style: TextStyle(color: AppPalette.navy),
                              ),
                              TextSpan(
                                text: 'Route',
                                style: TextStyle(color: AppPalette.cyan),
                              ),
                            ],
                          ),
                          style: TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  top: 96,
                  left: 0,
                  right: 0,
                  height: 500,
                  child: PageView.builder(
                    controller: _controller,
                    itemCount: _pages.length,
                    onPageChanged: (value) => setState(() => _page = value),
                    itemBuilder: (_, index) =>
                        _SlideContent(slide: _pages[index]),
                  ),
                ),
                Positioned(
                  top: 605,
                  left: 0,
                  right: 0,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      for (var index = 0; index < _pages.length; index++)
                        Semantics(
                          label: 'Page ${index + 1} of ${_pages.length}',
                          selected: index == _page,
                          child: GestureDetector(
                            onTap: () => _controller.animateToPage(
                              index,
                              duration: const Duration(milliseconds: 300),
                              curve: Curves.easeInOut,
                            ),
                            child: Container(
                              margin: const EdgeInsets.symmetric(horizontal: 4),
                              width: index == _page ? 14 : 11,
                              height: index == _page ? 14 : 11,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: index == _page
                                    ? AppPalette.cyan
                                    : const Color(0xFF80E6DD),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                Positioned(
                  top: 654,
                  left: 32,
                  right: 32,
                  height: 52,
                  child: Semantics(
                    button: true,
                    child: Material(
                      color: AppPalette.navy,
                      borderRadius: BorderRadius.circular(28),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: _next,
                        child: Stack(
                          children: [
                            const Positioned.fill(
                              child: CustomPaint(painter: _ButtonAccent()),
                            ),
                            const Positioned(
                              left: 0,
                              right: 60,
                              top: 0,
                              bottom: 0,
                              child: Center(
                                child: Text(
                                  'Get Started',
                                  style: TextStyle(
                                    fontSize: 20,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                            ),
                            const Positioned(
                              right: 22,
                              top: 0,
                              bottom: 0,
                              child: Icon(
                                Icons.arrow_forward,
                                color: AppPalette.navy,
                                size: 25,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class _Slide {
  const _Slide(this.asset, this.title, this.accent, this.description);
  final String asset, title, accent, description;
}

class _SlideContent extends StatelessWidget {
  const _SlideContent({required this.slide});
  final _Slide slide;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      SizedBox(
        height: 300,
        width: 391,
        child: ShaderMask(
          blendMode: BlendMode.dstIn,
          shaderCallback: (bounds) => const LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Colors.transparent,
              Colors.white,
              Colors.white,
              Colors.transparent,
            ],
            stops: [0, .12, .88, 1],
          ).createShader(bounds),
          child: Image.asset(
            'assets/images/onboarding/${slide.asset}.png',
            fit: BoxFit.contain,
            semanticLabel: '${slide.title}${slide.accent}',
          ),
        ),
      ),
      const SizedBox(height: 29),
      SizedBox(
        width: 351,
        height: 82,
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text.rich(
            TextSpan(
              children: [
                TextSpan(text: slide.title),
                TextSpan(
                  text: slide.accent,
                  style: const TextStyle(color: AppPalette.cyan),
                ),
              ],
            ),
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppPalette.ink,
              fontSize: 33,
              fontWeight: FontWeight.w800,
              height: 1.16,
              letterSpacing: -.9,
            ),
          ),
        ),
      ),
      const SizedBox(height: 18),
      SizedBox(
        width: 351,
        height: 71,
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.topCenter,
          child: Text(
            slide.description,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppPalette.navy,
              fontSize: 19,
              height: 1.25,
            ),
          ),
        ),
      ),
    ],
  );
}

class _ButtonAccent extends CustomPainter {
  const _ButtonAccent();
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(size.width - 54, 0)
      ..lineTo(size.width, 0)
      ..lineTo(size.width, size.height)
      ..lineTo(size.width - 83, size.height)
      ..cubicTo(
        size.width - 72,
        size.height,
        size.width - 68,
        0,
        size.width - 54,
        0,
      )
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          colors: [AppPalette.mint, Color(0xFF9AF0E7)],
        ).createShader(Offset.zero & size),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _Waves extends CustomPainter {
  const _Waves();
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final top = Path()
      ..moveTo(w * .67, 0)
      ..lineTo(w, 0)
      ..lineTo(w, 62)
      ..cubicTo(w * .90, 40, w * .77, 39, w * .67, 0)
      ..close();
    canvas.drawPath(top, Paint()..color = const Color(0xFF97F1E9));
    final pale = Path()
      ..moveTo(0, h - 43)
      ..cubicTo(w * .28, h + 16, w * .48, h - 4, w, h - 67)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      pale,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0xFFC4F6F2), Color(0xFF58DBD8)],
        ).createShader(Offset.zero & size),
    );
    final teal = Path()
      ..moveTo(w * .55, h)
      ..cubicTo(w * .73, h - 43, w * .87, h - 61, w, h - 67)
      ..lineTo(w, h)
      ..close();
    canvas.drawPath(teal, Paint()..color = AppPalette.cyan);
    final navy = Path()
      ..moveTo(w * .56, h)
      ..cubicTo(w * .72, h - 40, w * .90, h - 51, w, h - 39)
      ..lineTo(w, h)
      ..close();
    canvas.drawPath(navy, Paint()..color = AppPalette.navy);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
