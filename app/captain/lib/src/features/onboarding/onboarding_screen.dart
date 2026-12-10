import 'dart:async';

import 'package:flutter/material.dart';
import '../../core/app_palette.dart';
import '../../core/captain_locale.dart';

const _cyan = AppPalette.cyan;
const _dotBlue = AppPalette.navy;
const _transitionDuration = Duration(milliseconds: 320);
const _autoScrollDelay = Duration(milliseconds: 1200);

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  static const _slides = [
    _Slide(
      'delivery',
      'Deliver with Confidence',
      'Easy pickup alerts, clear drop-off instructions, and contactless confirmation ',
      'on every order.',
    ),
    _Slide(
      'navigation',
      'Faster Routes, Zero Guesswork',
      'Turn-by-turn navigation optimized for traffic so you reach every doorstep ',
      'on time.',
    ),
    _Slide(
      'earnings',
      'Drive More, Earn More',
      'Track your daily income in real time with instant payouts and ',
      'peak-hour bonuses.',
    ),
  ];

  final _controller = PageController();
  Timer? _autoScrollTimer;
  int _page = 0;
  bool _leaving = false;

  @override
  void initState() {
    super.initState();
    _scheduleAutoScroll();
  }

  void _scheduleAutoScroll() {
    _autoScrollTimer?.cancel();
    if (_leaving) return;
    _autoScrollTimer = Timer(_autoScrollDelay, () {
      if (_controller.hasClients &&
          !_controller.position.isScrollingNotifier.value &&
          ModalRoute.isCurrentOf(context) != false) {
        _goToPage((_page + 1) % _slides.length);
      }
    });
  }

  bool _handleScroll(ScrollNotification notification) {
    if (notification.depth != 0) return false;
    if (notification is ScrollStartNotification) {
      _autoScrollTimer?.cancel();
    } else if (notification is ScrollEndNotification) {
      _scheduleAutoScroll();
    }
    return false;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    for (final slide in _slides) {
      precacheImage(slide.image, context);
    }
  }

  @override
  void dispose() {
    _autoScrollTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _openWelcome() {
    if (_leaving) return;
    _leaving = true;
    _autoScrollTimer?.cancel();
    Navigator.of(context).pushReplacementNamed('/welcome');
  }

  void _goToPage(int index) {
    if (MediaQuery.disableAnimationsOf(context)) {
      _controller.jumpToPage(index);
      return;
    }
    _controller.animateToPage(
      index,
      duration: _transitionDuration,
      curve: Curves.easeInOutCubic,
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    body: SafeArea(
      child: Center(
        child: FittedBox(
          fit: BoxFit.contain,
          child: SizedBox(
            width: 378,
            height: 784,
            child: Stack(
              children: [
                Positioned(
                  top: 0,
                  right: 14,
                  child: TextButton(
                    onPressed: _openWelcome,
                    style: TextButton.styleFrom(foregroundColor: _dotBlue),
                    child: const CaptainText('Skip'),
                  ),
                ),
                Positioned(
                  top: 65,
                  left: 0,
                  right: 0,
                  child: Center(
                    child: Image.asset(
                      'assets/images/pickus_logo.png',
                      width: 190,
                      height: 72,
                      fit: BoxFit.contain,
                      semanticLabel: 'Pickus',
                    ),
                  ),
                ),
                Positioned(
                  top: 211,
                  bottom: 218,
                  left: 0,
                  right: 0,
                  child: NotificationListener<ScrollNotification>(
                    onNotification: _handleScroll,
                    child: PageView(
                      controller: _controller,
                      onPageChanged: (index) => setState(() => _page = index),
                      children: [
                        for (final slide in _slides)
                          _SlideContent(slide: slide),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  top: 602,
                  left: 0,
                  right: 0,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      for (var index = 0; index < _slides.length; index++)
                        Semantics(
                          label: context.tr('Page {number} of {total}', {
                            'number': '${index + 1}',
                            'total': '${_slides.length}',
                          }),
                          selected: index == _page,
                          child: InkWell(
                            onTap: () => _goToPage(index),
                            child: SizedBox(
                              width: 20,
                              height: 48,
                              child: Center(
                                child: AnimatedContainer(
                                  duration:
                                      MediaQuery.disableAnimationsOf(context)
                                      ? Duration.zero
                                      : const Duration(milliseconds: 180),
                                  width: index == _page ? 11 : 6,
                                  height: index == _page ? 11 : 6,
                                  decoration: BoxDecoration(
                                    shape: BoxShape.circle,
                                    color: index == _page ? _cyan : _dotBlue,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                Positioned(
                  top: 670,
                  left: 19,
                  right: 13,
                  height: 62,
                  child: FilledButton(
                    onPressed: _openWelcome,
                    style: FilledButton.styleFrom(
                      backgroundColor: _cyan,
                      foregroundColor: Colors.white,
                      shape: const StadiumBorder(),
                      textStyle: const TextStyle(
                        fontSize: 26,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    child: const CaptainText('Get Started'),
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
  const _Slide(this.asset, this.title, this.description, this.accent);

  final String asset, title, description, accent;

  ImageProvider get image => ResizeImage(
    AssetImage('assets/images/onboarding/$asset.png'),
    width: 1080,
  );
}

class _SlideContent extends StatelessWidget {
  const _SlideContent({required this.slide});

  final _Slide slide;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 24),
    child: Column(
      children: [
        CaptainText(
          slide.title,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontFamily: 'Libre Baskerville',
            fontSize: 23,
            fontWeight: FontWeight.w700,
            color: Colors.black,
            height: 1.25,
          ),
        ),
        const SizedBox(height: 15),
        Text.rich(
          TextSpan(
            text: context.tr(slide.description),
            children: [
              TextSpan(
                text: context.tr(slide.accent),
                style: const TextStyle(color: _cyan),
              ),
            ],
          ),
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontFamily: 'Libre Baskerville',
            fontSize: 12,
            color: Colors.black,
            height: 1.55,
          ),
        ),
        Expanded(
          child: Align(
            alignment: Alignment.bottomCenter,
            child: Image(
              image: slide.image,
              width: 330,
              height: 220,
              fit: BoxFit.contain,
              excludeFromSemantics: true,
            ),
          ),
        ),
        const SizedBox(height: 5),
      ],
    ),
  );
}
