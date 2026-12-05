import 'package:flutter/material.dart';

import '../login/login_screen.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  static const _navy = Color(0xFF10183E);
  static const _blue = Color(0xFF0866F5);
  static const _pages = [
    _OnboardingPage(
      image: 'assets/images/delivery_captain.png',
      title: 'Deliver Medicines\nSafely & On Time',
      description: 'Pick up from medical stores\nand deliver to customers.',
      imageLabel: 'Captain riding a medical delivery scooter',
    ),
    _OnboardingPage(
      image: 'assets/images/medical_shop.png',
      title: 'Receive & Pick Up\nOrders Easily',
      description:
          'Get assigned orders from nearby\nmedical stores and pick up\nsealed packages.',
      imageLabel: 'Medical shop with a sealed medicine parcel',
    ),
    _OnboardingPage(
      image: 'assets/images/delivery_navigation.png',
      title: 'Navigate & Deliver\nHassle-Free',
      description:
          'Get real-time route guidance,\ntrack your delivery and\ncomplete it with OTP.',
      imageLabel: 'Delivery route on a map',
    ),
    _OnboardingPage(
      image: 'assets/images/captain_earnings.png',
      title: 'Earn, Track & Grow',
      description:
          'Track your earnings, view\ndelivery history and unlock\nperformance rewards.',
      imageLabel: 'Captain celebrating delivery earnings',
    ),
  ];

  final PageController _controller = PageController();
  int _page = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _next() {
    if (_page < _pages.length - 1) {
      _controller.nextPage(
        duration: const Duration(milliseconds: 320),
        curve: Curves.easeInOut,
      );
    } else {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
      );
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    body: SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
        child: Column(
          children: [
            Expanded(
              child: PageView.builder(
                controller: _controller,
                itemCount: _pages.length,
                onPageChanged: (index) => setState(() => _page = index),
                itemBuilder: (context, index) =>
                    _PageContent(page: _pages[index]),
              ),
            ),
            const SizedBox(height: 18),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(
                _pages.length,
                (index) => AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  width: index == _page ? 12 : 10,
                  height: index == _page ? 12 : 10,
                  margin: const EdgeInsets.symmetric(horizontal: 5),
                  decoration: BoxDecoration(
                    color: index == _page ? _blue : const Color(0xFFC9DDF4),
                    shape: BoxShape.circle,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 30),
            SizedBox(
              width: double.infinity,
              height: 56,
              child: FilledButton(
                onPressed: _next,
                style: FilledButton.styleFrom(
                  backgroundColor: _blue,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(17),
                  ),
                ),
                child: const Stack(
                  children: [
                    Center(
                      child: Text(
                        'Get Started',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    Align(
                      alignment: Alignment.centerRight,
                      child: Icon(Icons.arrow_forward, size: 22),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _OnboardingPage {
  const _OnboardingPage({
    required this.image,
    required this.title,
    required this.description,
    required this.imageLabel,
  });
  final String image;
  final String title;
  final String description;
  final String imageLabel;
}

class _PageContent extends StatelessWidget {
  const _PageContent({required this.page});
  final _OnboardingPage page;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Expanded(
        child: SizedBox(
          width: double.infinity,
          child: Image.asset(
            page.image,
            fit: BoxFit.contain,
            semanticLabel: page.imageLabel,
          ),
        ),
      ),
      const SizedBox(height: 20),
      Text(
        page.title,
        textAlign: TextAlign.center,
        style: const TextStyle(
          color: _OnboardingScreenState._navy,
          fontSize: 27,
          height: 1.13,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.7,
        ),
      ),
      const SizedBox(height: 18),
      SizedBox(
        height: 75,
        child: Text(
          page.description,
          textAlign: TextAlign.center,
          style: const TextStyle(
            color: Color(0xFF536C96),
            fontSize: 16,
            height: 1.4,
          ),
        ),
      ),
    ],
  );
}
