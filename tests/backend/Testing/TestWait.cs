namespace NewsFeed.Testing;

/// <summary>
/// A time limit for the tests that wait for a task.
/// </summary>
public static class TestWait
{
    /// <summary>
    /// Fails the test when the task takes more than ten seconds.
    /// </summary>
    /// <param name="task">The task.</param>
    /// <returns>The task with a time limit.</returns>
    public static Task WithinAsync(Task task) => task.WaitAsync(TimeSpan.FromSeconds(10));

    /// <summary>
    /// Fails the test when the task takes more than ten seconds.
    /// </summary>
    /// <typeparam name="T">The result type.</typeparam>
    /// <param name="task">The task.</param>
    /// <returns>The task with a time limit.</returns>
    public static Task<T> WithinAsync<T>(Task<T> task) => task.WaitAsync(TimeSpan.FromSeconds(10));
}
