<?php
$title = 'GLAZE from PHP';
$rendered = date('H:i');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?php echo htmlspecialchars($title, ENT_QUOTES, 'UTF-8'); ?></title>
  <link rel="icon" href="../favicon.svg">
  <link rel="stylesheet" href="../glaze.css">
  <link rel="stylesheet" href="../site.css">
  <script type="module" src="../glaze.js"></script>
</head>
<body>
  <glaze-navbar>
    <a class="brand" href="../index.html">GLAZE</a>
    <a href="index.html">Examples</a>
  </glaze-navbar>
  <main class="wrap" style="padding:2rem 0 4rem">
    <h1><?php echo htmlspecialchars($title, ENT_QUOTES, 'UTF-8'); ?></h1>
    <p class="lede">The glass is still just HTML. PHP only printed the clock.</p>
    <div class="stage">
      <span class="blob coral"></span>
      <span class="block blue"></span>
      <span class="block gold"></span>
      <glaze-card>
        <p class="kicker">Rendered</p>
        <h2><?php echo htmlspecialchars($rendered, ENT_QUOTES, 'UTF-8'); ?></h2>
        <glaze-badge>PHP</glaze-badge>
      </glaze-card>
    </div>
  </main>
</body>
</html>
