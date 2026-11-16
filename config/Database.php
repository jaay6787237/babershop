<?php
declare(strict_types=1);

/**
 * Class Database (Singleton Pattern)
 * Mengelola koneksi PDO PostgreSQL (driver pgsql) secara terpusat.
 */
class Database
{
    private static ?Database $instance = null;
    private PDO $connection;

    private string $host;
    private string $port;
    private string $dbName;
    private string $username;
    private string $password;

    private function __construct()
    {
        $this->host     = getenv('PGHOST') ?: '127.0.0.1';
        $this->port     = getenv('PGPORT') ?: '5432';
        $this->dbName   = getenv('PGDATABASE') ?: 'barbershop_db';
        $this->username = getenv('PGUSER') ?: 'postgres';
        $this->password = getenv('PGPASSWORD') ?: 'postgres';

        $dsn = sprintf(
            'pgsql:host=%s;port=%s;dbname=%s',
            $this->host,
            $this->port,
            $this->dbName
        );

        try {
            $this->connection = new PDO($dsn, $this->username, $this->password, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            throw new RuntimeException('Koneksi PostgreSQL gagal: ' . $e->getMessage(), (int)$e->getCode(), $e);
        }
    }

    private function __clone() {}

    public function __wakeup(): void
    {
        throw new RuntimeException('Cannot unserialize singleton Database instance.');
    }

    public static function getInstance(): Database
    {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    public function getConnection(): PDO
    {
        return $this->connection;
    }
}
